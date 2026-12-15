/// <reference types="mocha" />

import assert from 'node:assert';

import { createPostgresClient } from '@blms/database';

import type { Dependencies } from '../../dependencies.js';

import { createDeleteCourses } from './index.js';

// Initialise the module-level `sql` helper the sweep builds its queries
// with. No connection is opened: the fake client below runs nothing.
createPostgresClient({
  database: 'test',
  host: '127.0.0.1',
  password: 'test',
  port: 1,
  username: 'test',
});

/** The tables the sweep empties, in order, read from the queries it runs. */
const sweptTables = async () => {
  const tables: string[] = [];
  const postgres = {
    exec: (query: { strings: readonly string[] }) => {
      const text = query.strings.join('?');
      const table = /DELETE FROM (\S+) WHERE last_sync < \?/.exec(text)?.[1];
      assert.ok(table, `not a last_sync sweep: ${text}`);
      tables.push(table);
      return Promise.resolve([]);
    },
  } as unknown as Dependencies['postgres'];

  const errors: string[] = [];
  await createDeleteCourses({ postgres })(Date.now(), errors);
  assert.deepStrictEqual(errors, []);
  return tables;
};

describe('createDeleteCourses', () => {
  it('sweeps the translations of a course whose language file is gone', async () => {
    const tables = await sweptTables();
    assert.ok(tables.includes('content.courses_localized'), tables.join(', '));
  });

  it('sweeps every localized table before the course itself', async () => {
    const tables = await sweptTables();
    assert.strictEqual(tables.at(-1), 'content.courses');
    for (const table of [
      'content.course_chapters_localized',
      'content.course_parts_localized',
      'content.courses_localized',
    ]) {
      assert.ok(tables.includes(table), table);
    }
  });
});
