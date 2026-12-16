/// <reference types="mocha" />

import assert from 'node:assert';
import { createHash } from 'node:crypto';

import { createPostgresClient } from '@blms/database';
import type {
  ContentReportChallenge,
  ContentReportProof,
  CreateContentReportInput,
} from '@blms/types';

import type { Dependencies } from '../../dependencies.js';
import { createContentReportGuard } from './content-report-guard.js';
import { createCreateContentReport } from './create-content-report.js';

// Initialise the module-level `sql` helper. No connection is opened: the fake
// client below never executes a query.
createPostgresClient({
  database: 'test',
  host: '127.0.0.1',
  password: 'test',
  port: 1,
  username: 'test',
});

const USER_ID = '6f1c1a8e-3d64-4b8f-9a55-2f9c0b7d1e11';

const input: CreateContentReportInput = {
  chapterId: 'chapter',
  courseId: 'course',
  device: 'desktop',
  kind: 'typo',
  language: 'en',
  page: '/en/courses/course/chapter',
};

const solve = (challenge: ContentReportChallenge): ContentReportProof => {
  for (let number = 0; number <= challenge.maxnumber; number++) {
    const hash = createHash('sha256')
      .update(`${challenge.salt}${number}`)
      .digest('hex');
    if (hash === challenge.challenge) {
      return { ...challenge, number };
    }
  }
  throw new Error('unsolvable challenge');
};

// `rows` answers each query in turn; queries are recorded.
const setup = (rows: Array<Array<{ id: string }>> = []) => {
  const queries: string[] = [];
  const postgres = {
    exec: async (query: { strings: readonly string[] }) => {
      queries.push(query.strings.join('?'));
      return rows.shift() ?? [{ id: 'inserted' }];
    },
  } as unknown as Dependencies['postgres'];

  const guard = createContentReportGuard({
    limits: {
      anonymous: [{ max: 2, windowMs: 60_000 }],
      global: [{ max: 100, windowMs: 60_000 }],
      member: [{ max: 3, windowMs: 60_000 }],
    },
    secret: 'test secret',
  });

  return {
    create: createCreateContentReport({ postgres }, guard),
    guard,
    queries,
  };
};

const codeOf = (promise: Promise<unknown>) =>
  promise.then(
    () => undefined,
    (e: unknown) => (e as { code?: string }).code,
  );

describe('content reports: create', () => {
  it('answers a filled honeypot with an id, and stores nothing', async () => {
    const { create, queries } = setup();

    const { id } = await create({ ...input, website: 'spam' }, { ip: '::1' });

    assert.match(id, /^[\da-f-]{36}$/);
    assert.equal(queries.length, 0);
  });

  it('requires a solved challenge from a reader not logged in', async () => {
    const { create, queries } = setup();

    assert.equal(await codeOf(create(input, { ip: '::1' })), 'BAD_REQUEST');
    assert.equal(queries.length, 0);
  });

  it('stores the report of a reader who solved the challenge', async () => {
    const { create, guard, queries } = setup();
    const proof = solve(guard.challenge());

    const { id } = await create({ ...input, proof }, { ip: '::1' });

    assert.equal(id, 'inserted');
    assert.equal(queries.length, 1);
    assert.match(queries[0], /INSERT INTO content\.content_reports/);
  });

  it('refuses a challenge used twice', async () => {
    const { create, guard } = setup();
    const proof = solve(guard.challenge());

    await create({ ...input, proof }, { ip: '::1' });
    assert.equal(
      await codeOf(create({ ...input, proof }, { ip: '::2' })),
      'BAD_REQUEST',
    );
  });

  it('lets a logged-in reader report without a challenge', async () => {
    const { create } = setup();

    const { id } = await create(input, { ip: '::1', userId: USER_ID });

    assert.equal(id, 'inserted');
  });

  it('stores a report from a page that is not a chapter', async () => {
    const { create } = setup();

    const { id } = await create(
      { device: 'mobile', kind: 'bug', language: 'fr', page: '/fr/courses' },
      { ip: '::1', userId: USER_ID },
    );

    assert.equal(id, 'inserted');
  });

  it('counts a passage reported again on its open report', async () => {
    const { create, queries } = setup([[{ id: 'existing' }]]);
    const passage = { after: 'b', before: 'a', text: 'teh' };

    const { id } = await create(
      { ...input, passage },
      { ip: '::1', userId: USER_ID },
    );

    assert.equal(id, 'existing');
    assert.equal(queries.length, 1);
    assert.match(queries[0], /SET count = count \+ 1/);
  });

  it('keeps a passage reported again with details apart', async () => {
    const { create, queries } = setup();
    const passage = { after: 'b', before: 'a', text: 'teh' };

    const { id } = await create(
      { ...input, details: 'It should read "the"', passage },
      { ip: '::1', userId: USER_ID },
    );

    assert.equal(id, 'inserted');
    assert.equal(queries.length, 1);
    assert.match(queries[0], /INSERT INTO content\.content_reports/);
  });

  it('stops a reader past the limit with TOO_MANY_REQUESTS', async () => {
    const { create } = setup();
    const caller = { ip: '::1', userId: USER_ID };

    for (let i = 0; i < 3; i++) {
      await create(input, caller);
    }
    assert.equal(await codeOf(create(input, caller)), 'TOO_MANY_REQUESTS');
  });

  it('charges no limit for a request without a solved proof', async () => {
    const { create, guard } = setup();

    for (let i = 0; i < 5; i++) {
      assert.equal(await codeOf(create(input, { ip: '::1' })), 'BAD_REQUEST');
    }
    const proof = solve(guard.challenge());
    assert.equal(
      (await create({ ...input, proof }, { ip: '::1' })).id,
      'inserted',
    );
  });

  it('counts readers not logged in by IP', async () => {
    const { create, guard } = setup();

    for (let i = 0; i < 2; i++) {
      const proof = solve(guard.challenge());
      await create({ ...input, proof }, { ip: '::1' });
    }
    const proof = solve(guard.challenge());
    assert.equal(
      await codeOf(create({ ...input, proof }, { ip: '::1' })),
      'TOO_MANY_REQUESTS',
    );
    assert.equal(
      (await create({ ...input, proof }, { ip: '::2' })).id,
      'inserted',
    );
  });
});
