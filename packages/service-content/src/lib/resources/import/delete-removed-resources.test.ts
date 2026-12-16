/// <reference types="mocha" />

import assert from 'node:assert';

import { createPostgresClient } from '@blms/database';

import type { Dependencies } from '../../dependencies.js';

import {
  type ChangedResource,
  createDeleteRemovedResources,
  type ResourcesRead,
  updateEveryResource,
} from './index.js';

// Initialise the module-level `sql` helper. No connection is opened: the fake
// client below never executes a query.
createPostgresClient({
  database: 'test',
  host: '127.0.0.1',
  password: 'test',
  port: 1,
  username: 'test',
});

/** The queries the removal runs, with their values. */
const run = async (read: ResourcesRead, fail = false) => {
  const queries: { text: string; values: unknown[] }[] = [];
  const postgres = {
    exec: (query: { strings: readonly string[]; args: unknown[] }) => {
      queries.push({
        text: query.strings.join('?').replace(/\s+/g, ' '),
        values: query.args,
      });
      return fail ? Promise.reject(new Error('down')) : Promise.resolve([]);
    },
  } as unknown as Dependencies['postgres'];

  const errors: string[] = [];
  await createDeleteRemovedResources({ postgres })(read, errors);
  return { queries, errors };
};

const resource = (path: string) =>
  ({
    category: path.split('/')[1],
    files: [],
    fullPath: path,
    path,
    type: 'resources',
  }) as unknown as ChangedResource;

describe('updateEveryResource', () => {
  it('counts a folder whose files failed as read, and as failed', async () => {
    const errors: string[] = [];
    const read = await updateEveryResource(
      [
        resource('resources/books/the-bitcoin-standard'),
        resource('resources/books/broken'),
      ],
      async ({ path }, sink) => {
        if (path === 'resources/books/broken') sink.push('YAML error');
      },
      errors,
    );
    assert.deepStrictEqual(read, {
      paths: ['resources/books/the-bitcoin-standard', 'resources/books/broken'],
      failedPaths: ['resources/books/broken'],
    });
    assert.deepStrictEqual(errors, ['YAML error']);
  });
});

describe('createDeleteRemovedResources', () => {
  it('removes every resource whose folder the sync did not read', async () => {
    const { queries, errors } = await run({
      paths: [
        'resources/books/the-bitcoin-standard',
        'resources/podcasts/what-bitcoin-did',
      ],
      failedPaths: [],
    });
    assert.deepStrictEqual(errors, []);
    assert.strictEqual(queries.length, 1);
    assert.match(
      queries[0].text,
      /DELETE FROM content\.resources WHERE NOT \(path = ANY\(\?\)\)/,
    );
    assert.deepStrictEqual(queries[0].values, [
      [
        'resources/books/the-bitcoin-standard',
        'resources/podcasts/what-bitcoin-did',
      ],
      [],
    ]);
  });

  it('keeps the category of a new folder that failed', async () => {
    // `books/a` renamed to `books/b` with a broken file: the row still holds
    // `books/a`, which only this guard keeps
    const { queries } = await run({
      paths: ['resources/books/b'],
      failedPaths: ['resources/books/b'],
    });
    const { text } = queries[0];
    assert.ok(text.includes('AND NOT (category = ANY( SELECT split_part('));
    assert.ok(text.includes('FROM unnest(?::text[]) AS failed(path)'));
    assert.ok(text.includes('SELECT 1 FROM content.resources AS known'));
    assert.ok(text.includes('WHERE known.path = failed.path )'));
    assert.deepStrictEqual(queries[0].values, [
      ['resources/books/b'],
      ['resources/books/b'],
    ]);
  });

  it('removes nothing when the sync read no resource at all', async () => {
    const { queries, errors } = await run({ paths: [], failedPaths: [] });
    assert.deepStrictEqual(queries, []);
    assert.deepStrictEqual(errors, []);
  });

  it('reports a failed removal as a sync error', async () => {
    const { errors } = await run(
      { paths: ['resources/books/x'], failedPaths: [] },
      true,
    );
    assert.deepStrictEqual(errors, ['Error deleting removed resources']);
  });
});
