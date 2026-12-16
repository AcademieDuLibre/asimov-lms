/// <reference types="mocha" />

import assert from 'node:assert';

import { createPostgresClient } from '@blms/database';

import type { Dependencies } from '../../../dependencies.js';
import {
  createCancelAccountDeletion,
  createEraseDeletedAccounts,
  createRequestAccountDeletion,
  erasedFileKeys,
} from './account-deletion.js';

// Initialise the module-level `sql` helper. No connection is opened: the fake
// client below never executes a query.
createPostgresClient({
  database: 'test',
  host: '127.0.0.1',
  password: 'test',
  port: 1,
  username: 'test',
});

interface FakeQuery {
  strings?: readonly string[];
  args?: readonly unknown[];
}

interface Executed {
  text: string;
  args: unknown[];
}

const isFakeQuery = (value: unknown): value is FakeQuery =>
  !!value && typeof value === 'object' && 'strings' in value;

// A fragment inside a query (`sql``AND …```) is folded into it
const flatten = (query: FakeQuery): Executed => {
  const parts = [...(query.strings ?? [])];
  const args: unknown[] = [];
  for (const arg of query.args ?? []) {
    if (isFakeQuery(arg)) {
      const nested = flatten(arg);
      parts.push(nested.text);
      args.push(...nested.args);
    } else {
      args.push(arg);
    }
  }
  return { args, text: parts.join('?') };
};

const createFake = (
  respond: (text: string) => unknown[],
  email: Record<string, unknown> = {},
) => {
  const executed: Executed[] = [];
  const deleted: string[] = [];
  const postgres = {
    exec: async (query: FakeQuery) => {
      const flat = flatten(query);
      executed.push(flat);
      return respond(flat.text);
    },
    begin: async (callback: (tx: unknown) => Promise<unknown>) => {
      const tx = async (strings: readonly string[], ...args: unknown[]) => {
        const flat = { args, text: strings.join('?') };
        executed.push(flat);
        return respond(flat.text);
      };
      return callback(tx);
    },
  };
  const s3 = {
    delete: async (key: string) => {
      deleted.push(key);
    },
  };
  const config = {
    email: {
      from: 'no-reply@example.org',
      fromName: 'Example Academy',
      language: 'en',
      replyTo: 'help@example.org',
      smtpUrl: null,
      transport: 'none',
      ...email,
    },
    sendgrid: { email: null, enable: false, key: null },
  };
  const ran = (pattern: RegExp) => executed.filter((q) => pattern.test(q.text));

  return {
    deleted,
    dependencies: { config, postgres, s3 } as unknown as Dependencies,
    ran,
  };
};

describe('account deletion', () => {
  it('closes the account, logs it out everywhere and keeps the reason apart', async () => {
    const { dependencies, ran } = createFake((text) =>
      text.includes('SET deletion_requested_at')
        ? [{ email: null, username: 'alice' }]
        : [],
    );

    const result = await createRequestAccountDeletion(dependencies)({
      feedback: '  Too many emails  ',
      uid: 'uid-alice',
    });

    assert.deepEqual(ran(/DELETE FROM users\.sessions/)[0]?.args, [
      'uid-alice',
    ]);
    const saved = ran(/INSERT INTO users\.account_deletion_feedback/);
    assert.deepEqual(saved[0]?.args, ['Too many emails']);
    assert.equal(result.contact, 'help@example.org');
  });

  it('gives no address to write to but the reply-to one', async () => {
    const { dependencies } = createFake(
      (text) =>
        text.includes('SET deletion_requested_at')
          ? [{ email: null, username: 'alice' }]
          : [],
      { replyTo: null },
    );

    const result = await createRequestAccountDeletion(dependencies)({
      uid: 'uid-alice',
    });

    assert.equal(result.contact, null);
  });

  it('sends no email through SendGrid, which has no template for it', async () => {
    const { dependencies } = createFake(
      (text) =>
        text.includes('SET deletion_requested_at')
          ? [{ email: 'alice@example.org', username: 'alice' }]
          : [],
      { transport: 'sendgrid' },
    );
    Object.assign(dependencies.config, {
      sendgrid: { email: 'x@example.org', enable: true, key: 'key' },
    });
    const sent: unknown[] = [];
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async (...args: unknown[]) => {
      sent.push(args);
      return new Response('{}');
    }) as typeof fetch;

    try {
      await createRequestAccountDeletion(dependencies)({ uid: 'uid-alice' });
    } finally {
      globalThis.fetch = realFetch;
    }

    assert.equal(sent.length, 0);
  });

  it('saves no reason when none was given', async () => {
    const { dependencies, ran } = createFake((text) =>
      text.includes('SET deletion_requested_at')
        ? [{ email: null, username: 'bob' }]
        : [],
    );

    await createRequestAccountDeletion(dependencies)({
      feedback: '   ',
      uid: 'uid-bob',
    });

    assert.equal(ran(/account_deletion_feedback/).length, 0);
  });

  it('refuses to undo a deletion that does not exist', async () => {
    const { dependencies } = createFake(() => []);
    await assert.rejects(
      createCancelAccountDeletion(dependencies)('uid-carol'),
      /No deletion to undo/,
    );
  });

  // The erase's queries, as the fake answers them
  const due = (
    text: string,
    { locked = true, paid = true }: { locked?: boolean; paid?: boolean } = {},
  ) => {
    if (text.includes('FOR UPDATE')) {
      return locked ? [{ email: 'dave@example.org' }] : [];
    }
    if (text.includes('make_interval')) return [{ uid: 'uid-dave' }];
    if (text.includes('AS files')) {
      return [{ path: 'user-files/pic-1' }, { path: 'certificates/c-1.pdf' }];
    }
    if (text.includes('users.course_progress')) {
      return [
        {
          assignmentId: 'as-1',
          assignmentName: 'Final Essay',
          courseId: 'btc101',
          username: 'Dave',
        },
      ];
    }
    if (paid && text.includes('INSERT INTO users.accounts')) {
      return [{ uid: 'uid-keeper' }];
    }
    return [];
  };

  it('erases an account after the grace period, keeping its invoices apart', async () => {
    const { dependencies, deleted, ran } = createFake((text) => due(text));

    const erased = await createEraseDeletedAccounts(dependencies)();

    assert.equal(erased, 1);
    const moved = ran(/UPDATE users\.(course|event|general)_payment/);
    assert.equal(moved.length, 3);
    for (const query of moved) {
      assert.deepEqual(query.args, ['uid-keeper', 'uid-dave']);
    }
    const removal = ran(/DELETE FROM users\.accounts/);
    assert.deepEqual(removal[0]?.args, ['uid-dave']);
    assert.deepEqual(deleted, [
      'user-files/pic-1',
      'certificates/c-1.pdf',
      'course-assignments/btc101/submitted/as-1/uid-dave.pdf',
      'course-assignments/btc101/submitted/final-essay_dave.pdf',
    ]);
  });

  it("clears the address its readers' reports keep", async () => {
    const { dependencies, ran } = createFake((text) => due(text));

    await createEraseDeletedAccounts(dependencies)();

    const cleared = ran(/UPDATE content\.content_reports/);
    assert.equal(cleared.length, 1);
    assert.match(cleared[0]?.text ?? '', /email = NULL, ip_hash = NULL/);
    assert.deepEqual(cleared[0]?.args, [
      'uid-dave',
      'dave@example.org',
      'dave@example.org',
    ]);
  });

  it('keeps an account restored before its turn whole', async () => {
    const { dependencies, deleted, ran } = createFake((text) =>
      due(text, { locked: false }),
    );

    const erased = await createEraseDeletedAccounts(dependencies)();

    assert.equal(erased, 0);
    assert.equal(ran(/INSERT INTO users\.accounts/).length, 0);
    assert.equal(ran(/_payment SET uid/).length, 0);
    assert.equal(ran(/DELETE FROM users\.accounts/).length, 0);
    assert.deepEqual(deleted, []);
  });

  it('moves nothing when the account paid for nothing', async () => {
    const { dependencies, ran } = createFake((text) =>
      due(text, { paid: false }),
    );

    await createEraseDeletedAccounts(dependencies)();

    assert.equal(ran(/_payment SET uid/).length, 0);
    assert.equal(ran(/DELETE FROM users\.accounts/).length, 1);
  });

  it('names a submission as the server and the older academy did', () => {
    const keys = erasedFileKeys('uid-erin', {
      keys: [],
      submissions: [
        {
          assignmentId: 'as-2',
          assignmentName: null,
          courseId: 'min101',
          username: 'érin',
        },
      ],
    });

    assert.deepEqual(keys, [
      'course-assignments/min101/submitted/as-2/uid-erin.pdf',
      'course-assignments/min101/submitted/_erin.pdf',
    ]);
  });
});
