/// <reference types="mocha" />

import assert from 'node:assert';

import { UserRole } from '@blms/constants';
import { createPostgresClient } from '@blms/database';

import type { Dependencies } from '#src/dependencies.js';
import type { Context } from '#src/trpc/index.js';

import { reportClientIp } from './content/content-reports.js';
import { trpcRouter } from './trpc-router.js';

// `content.contentReports.*`: a reader's report of an error on a page, and
// the review side, for admins.

// Initialise the module-level `sql` helper. No connection is opened: the fake
// client below never executes a query.
createPostgresClient({
  database: 'test',
  host: '127.0.0.1',
  password: 'test',
  port: 1,
  username: 'test',
});

const createCaller = (
  session: Record<string, unknown> = {},
  contentReports = true,
) => {
  let queries = 0;

  const dependencies = {
    config: {
      contentReports,
      contentReportsProxyHops: 0,
      contentReportsSecret: 'test secret',
    },
    postgres: {
      exec: async () => {
        queries += 1;
        return [{ id: 'stored' }];
      },
    },
  } as unknown as Dependencies;

  // Test double: only the parts of the Express context the procedures read.
  const ctx = {
    dependencies: { ...dependencies, log: () => {} },
    log: () => {},
    req: { ip: '192.0.2.1', log: () => {}, session },
    requestId: 'test',
    res: {},
    sessionId: 'test',
  } as unknown as Context;

  return {
    caller: trpcRouter.createCaller(ctx),
    queries: () => queries,
  };
};

const report = {
  chapterId: 'chapter',
  courseId: 'course',
  device: 'mobile' as const,
  kind: 'typo' as const,
  language: 'en',
  page: '/en/courses/course/chapter',
};

const codeOf = (promise: Promise<unknown>) =>
  promise.then(
    () => undefined,
    (e: unknown) => (e as { code?: string }).code,
  );

describe('content reports', () => {
  it('is NOT_FOUND, without a query, when the option is off', async () => {
    const { caller, queries } = createCaller({}, false);

    assert.equal(
      await codeOf(caller.content.contentReports.challenge()),
      'NOT_FOUND',
    );
    assert.equal(
      await codeOf(
        caller.content.contentReports.create({ ...report, website: 'x' }),
      ),
      'NOT_FOUND',
    );
    assert.equal(queries(), 0);
  });

  it('issues an ALTCHA challenge', async () => {
    const { caller } = createCaller();

    const challenge = await caller.content.contentReports.challenge();

    assert.equal(challenge.algorithm, 'SHA-256');
    assert.match(challenge.challenge, /^[\da-f]{64}$/);
    assert.match(challenge.signature, /^[\da-f]{64}$/);
    assert.match(challenge.salt, /\?expires=\d+&$/);
    assert.ok(challenge.maxnumber > 0);
  });

  it('answers a filled honeypot with an id, without a query', async () => {
    const { caller, queries } = createCaller();

    const { id } = await caller.content.contentReports.create({
      ...report,
      website: 'https://spam.example',
    });

    assert.ok(id);
    assert.equal(queries(), 0);
  });

  it('refuses an unknown kind', async () => {
    const { caller, queries } = createCaller();

    const code = await codeOf(
      caller.content.contentReports.create({
        ...report,
        kind: 'rant' as 'typo',
      }),
    );

    assert.equal(code, 'BAD_REQUEST');
    assert.equal(queries(), 0);
  });

  it('refuses oversized fields', async () => {
    const { caller } = createCaller();

    for (const oversized of [
      { details: 'x'.repeat(2001) },
      { chapterId: 'x'.repeat(65) },
      { page: `/${'x'.repeat(512)}` },
      { page: 'https://elsewhere.example/' },
      { page: '//elsewhere.example/' },
      { page: '/\\elsewhere.example/' },
      { passage: { after: '', before: '', text: 'x'.repeat(1001) } },
      { passage: { after: 'x'.repeat(201), before: '', text: 'x' } },
      { email: `${'x'.repeat(250)}@example.com` },
    ]) {
      assert.equal(
        await codeOf(
          caller.content.contentReports.create({ ...report, ...oversized }),
        ),
        'BAD_REQUEST',
        JSON.stringify(Object.keys(oversized)),
      );
    }
  });

  it('refuses unknown fields', async () => {
    const { caller } = createCaller();

    const code = await codeOf(
      caller.content.contentReports.create({
        ...report,
        extra: true,
      } as typeof report),
    );

    assert.equal(code, 'BAD_REQUEST');
  });

  it('requires a solved challenge from a reader not logged in', async () => {
    const { caller, queries } = createCaller();

    const code = await codeOf(caller.content.contentReports.create(report));

    assert.equal(code, 'BAD_REQUEST');
    assert.equal(queries(), 0);
  });

  it('keeps the review side to admins', async () => {
    const student = { role: UserRole.Student, uid: 'student' };
    for (const session of [{}, student]) {
      const { caller, queries } = createCaller(session);
      assert.equal(
        await codeOf(caller.content.contentReports.list({ view: 'open' })),
        'UNAUTHORIZED',
      );
      assert.equal(
        await codeOf(
          caller.content.contentReports.setStatus({
            id: '6f1c1a8e-3d64-4b8f-9a55-2f9c0b7d1e11',
            status: 'fixed',
          }),
        ),
        'UNAUTHORIZED',
      );
      assert.equal(queries(), 0);
    }
  });

  it('refuses an unknown status', async () => {
    const { caller } = createCaller({ role: UserRole.Admin, uid: 'admin' });
    const code = await codeOf(
      caller.content.contentReports.setStatus({
        id: '6f1c1a8e-3d64-4b8f-9a55-2f9c0b7d1e11',
        // @ts-expect-error not a status
        status: 'gone',
      }),
    );
    assert.equal(code, 'BAD_REQUEST');
  });
});

describe('content reports: client IP', () => {
  const req = {
    forwardedFor: '203.0.113.9, 198.51.100.7',
    ip: '203.0.113.9',
    peer: '10.0.0.2',
  };

  it("keeps Express's address when no proxy is declared", () => {
    assert.equal(reportClientIp(req, 0), '203.0.113.9');
  });

  it('takes the address the outermost declared proxy saw', () => {
    // One proxy: the client wrote 203.0.113.9 itself and the proxy appended
    // 198.51.100.7. Two: the outer one appended 203.0.113.9.
    assert.equal(reportClientIp(req, 1), '198.51.100.7');
    assert.equal(reportClientIp(req, 2), '203.0.113.9');
  });

  it('reads a header sent several times', () => {
    const repeated = {
      ...req,
      forwardedFor: ['203.0.113.9', '198.51.100.7'],
    };
    assert.equal(reportClientIp(repeated, 1), '198.51.100.7');
  });

  it('takes the peer when the request came without a proxy', () => {
    assert.equal(
      reportClientIp({ ...req, forwardedFor: undefined }, 1),
      '10.0.0.2',
    );
  });
});
