/// <reference types="mocha" />

import assert from 'node:assert';

import { createPostgresClient } from '@blms/database';

import type { Dependencies } from '#src/dependencies.js';
import type { Context } from '#src/trpc/index.js';

import { trpcRouter } from './trpc-router.js';

// The library (`user.library`): served only when the `library` option
// (`LIBRARY`) is on, to a signed-in user, on that user's rows.

// Initialise the module-level `sql` helper. No connection is opened: the fake
// client below never executes a query.
createPostgresClient({
  database: 'test',
  host: '127.0.0.1',
  password: 'test',
  port: 1,
  username: 'test',
});

const TUTORIAL = '2b7dc507-81e3-4b70-88e6-41ed44239966';

const createCaller = ({
  library = true,
  signedIn = true,
  answers = [],
}: {
  library?: boolean;
  signedIn?: boolean;
  /** What each query answers, in order. */
  answers?: unknown[][];
} = {}) => {
  const queries: string[] = [];

  const dependencies = {
    config: { library },
    postgres: {
      exec: async (query: { strings?: readonly string[] }) => {
        queries.push((query.strings ?? []).join('?'));
        return answers[queries.length - 1] ?? [];
      },
    },
  } as unknown as Dependencies;

  const session: Record<string, unknown> = signedIn
    ? { permissions: null, role: 'student', uid: 'uid-alice' }
    : {};

  // Test double: only the parts of the Express context the procedures read.
  const ctx = {
    dependencies: { ...dependencies, log: () => {} },
    log: () => {},
    req: { log: () => {}, session },
    requestId: 'test',
    res: {},
    sessionId: 'test',
  } as unknown as Context;

  return { caller: trpcRouter.createCaller(ctx), queries };
};

const codeOf = (error: unknown) => String((error as { code?: string })?.code);

describe('library procedures', () => {
  it('is NOT_FOUND, without a query, when the option is off', async () => {
    const { caller, queries } = createCaller({ library: false });

    for (const call of [
      () => caller.user.library.ids(),
      () => caller.user.library.list({ language: 'en' }),
      () => caller.user.library.save({ id: 'btc101', kind: 'course' }),
      () => caller.user.library.remove({ id: 'btc101', kind: 'course' }),
    ]) {
      const error = await call().catch((e: unknown) => e);
      assert.match(codeOf(error), /NOT_FOUND/);
    }
    assert.equal(queries.length, 0);
  });

  it('is for signed-in users only', async () => {
    const { caller, queries } = createCaller({ signedIn: false });

    const error = await caller.user.library.ids().catch((e: unknown) => e);

    assert.match(codeOf(error), /UNAUTHORIZED/);
    assert.equal(queries.length, 0);
  });

  it('keeps an item that exists, on the user of the session', async () => {
    const { caller, queries } = createCaller({
      answers: [[], [{ found: 1 }]],
    });

    await caller.user.library.save({ id: TUTORIAL, kind: 'tutorial' });

    assert.equal(queries.length, 2);
    assert.match(
      queries[1],
      /INSERT INTO users\.saved_items \(uid, tutorial_id\)/,
    );
  });

  it('is NOT_FOUND for an item that does not exist', async () => {
    const { caller } = createCaller({
      answers: [[], [{ found: 0 }]],
    });

    const error = await caller.user.library
      .save({ id: 'nothing', kind: 'course' })
      .catch((e: unknown) => e);

    assert.match(codeOf(error), /NOT_FOUND/);
  });

  it('refuses a full library', async () => {
    const full = Array.from({ length: 1000 }, (_, i) => ({
      id: `course-${i}`,
      kind: 'course',
    }));
    const { caller, queries } = createCaller({ answers: [full] });

    const error = await caller.user.library
      .save({ id: 'btc101', kind: 'course' })
      .catch((e: unknown) => e);

    assert.match(codeOf(error), /TOO_MANY_REQUESTS/);
    assert.equal(queries.length, 1, 'an item was kept past the limit');
  });

  it('keeps an item already there, even in a full library', async () => {
    const full = Array.from({ length: 1000 }, (_, i) => ({
      id: `course-${i}`,
      kind: 'course',
    }));
    const { caller, queries } = createCaller({ answers: [full] });

    await caller.user.library.save({ id: 'course-7', kind: 'course' });

    assert.equal(queries.length, 1, 'a kept item was saved again');
  });

  it('refuses a tutorial or a resource id that is not a uuid', async () => {
    const { caller, queries } = createCaller();

    for (const kind of ['tutorial', 'resource'] as const) {
      const error = await caller.user.library
        .save({ id: "1' OR '1'='1", kind })
        .catch((e: unknown) => e);
      assert.match(codeOf(error), /BAD_REQUEST/);
    }
    assert.equal(queries.length, 0);
  });

  it('removes from the right column', async () => {
    const { caller, queries } = createCaller();

    await caller.user.library.remove({ id: TUTORIAL, kind: 'resource' });

    assert.match(queries[0], /resource_id = \?/);
  });

  it('lists the cards that have a title', async () => {
    const savedAt = new Date('2026-01-02T03:04:05Z');
    const row = {
      category: null,
      id: 'btc101',
      image: 'thumbnail.webp',
      kind: 'course',
      lastCommit: 'abc',
      path: 'courses/btc101',
      savedAt,
      subcategory: null,
      title: 'Bitcoin',
      urlName: 'Bitcoin',
    };
    const { caller } = createCaller({
      answers: [[row, { ...row, id: 'gone', title: null, urlName: null }]],
    });

    const items = await caller.user.library.list({ language: 'FR' });

    assert.deepEqual(items, [row]);
  });
});
