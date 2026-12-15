/// <reference types="mocha" />

import assert from 'node:assert';

import { createPostgresClient } from '@blms/database';
import { hash } from 'argon2';

import type { Dependencies } from '#src/dependencies.js';
import type { Context } from '#src/trpc/index.js';

import { trpcRouter } from './trpc-router.js';

// Account deletion: `user.accountDeletion.request` is served only when the
// `accountDeletion` option (`ACCOUNT_DELETION`) is on, the review is for
// admins, and a deleted account cannot log in.

// Initialise the module-level `sql` helper. No connection is opened: the fake
// client below never executes a query.
createPostgresClient({
  database: 'test',
  host: '127.0.0.1',
  password: 'test',
  port: 1,
  username: 'test',
});

const createCaller = ({
  accountDeletion = true,
  role = 'student',
  signedIn = true,
  rows = [],
}: {
  accountDeletion?: boolean;
  role?: string;
  signedIn?: boolean;
  rows?: unknown[];
} = {}) => {
  let queries = 0;

  const dependencies = {
    config: {
      accountDeletion,
      email: { replyTo: null, transport: 'none' },
      sendgrid: { enable: false },
    },
    postgres: {
      exec: async () => {
        queries += 1;
        return rows;
      },
    },
  } as unknown as Dependencies;

  const session: Record<string, unknown> = {
    destroy: (done: () => void) => done(),
    ...(signedIn ? { permissions: null, role, uid: 'uid-alice' } : {}),
  };

  // Test double: only the parts of the Express context the procedures read.
  const ctx = {
    dependencies: { ...dependencies, log: () => {} },
    log: () => {},
    req: { log: () => {}, session },
    requestId: 'test',
    res: {},
    sessionId: 'test',
  } as unknown as Context;

  return {
    caller: trpcRouter.createCaller(ctx),
    queries: () => queries,
    session,
  };
};

const codeOf = (error: unknown) => String((error as { code?: string })?.code);

describe('account deletion procedures', () => {
  it('is NOT_FOUND, without a query, when the option is off', async () => {
    const { caller, queries } = createCaller({ accountDeletion: false });

    const error = await caller.user.accountDeletion
      .request({})
      .catch((e: unknown) => e);

    assert.match(codeOf(error), /NOT_FOUND/);
    assert.equal(queries(), 0, 'an account was closed while switched off');
  });

  it('closes the account when the option is on', async () => {
    const { caller } = createCaller({
      rows: [{ email: null, username: 'alice' }],
    });

    const result = await caller.user.accountDeletion.request({});

    assert.deepEqual(result, { contact: null });
  });

  it('leaves the review and the restore to admins', async () => {
    const { caller, queries } = createCaller();

    for (const call of [
      () => caller.user.accountDeletion.pending(),
      () => caller.user.accountDeletion.feedback(),
      () =>
        caller.user.accountDeletion.cancel({
          uid: '2b7dc507-81e3-4b70-88e6-41ed44239966',
        }),
    ]) {
      const error = await call().catch((e: unknown) => e);
      assert.match(codeOf(error), /UNAUTHORIZED/);
    }
    assert.equal(queries(), 0);
  });

  it('refuses to log in to a deleted account, even with its password', async () => {
    const passwordHash = await hash('correct horse');
    const { caller, session } = createCaller({
      signedIn: false,
      rows: [
        {
          deletionRequestedAt: new Date(),
          email: null,
          passwordHash,
          role: 'student',
          uid: 'uid-alice',
          username: 'alice',
        },
      ],
    });

    const error = await caller.auth.credentials
      .login({ password: 'correct horse', username: 'alice' })
      .catch((e: unknown) => e);

    assert.match(codeOf(error), /FORBIDDEN/);
    assert.equal(session.uid, undefined, 'a session was opened');
  });
});
