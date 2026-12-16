/// <reference types="mocha" />

import assert from 'node:assert';

import { UserPermission, UserRole } from '@blms/constants';
import { createPostgresClient } from '@blms/database';
import type { UserAccount } from '@blms/types';
import { Router } from 'express';

import type { Dependencies } from '#src/dependencies.js';

import {
  createEnsureDemoAccount,
  createRestDemoAccountsRoutes,
  type DemoAccountServices,
  demoAccountsEnabled,
  safeRedirect,
} from './rest/demo-accounts.js';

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

const HOST = 'preview.example';

const account = (fields: Partial<UserAccount>) =>
  ({
    deletionRequestedAt: null,
    permissions: [],
    professorId: null,
    role: UserRole.Student,
    ...fields,
  }) as UserAccount;

// An existing demo student, made by the route: it is only read.
const student = account({
  contributorId: 'demo:student',
  uid: 'uid-demo-student',
  username: 'demo-student',
});

// Someone registered the name of a demo account before the route did.
const squatter = account({
  contributorId: 'abandon-ability',
  uid: 'uid-squatter',
  username: 'demo-admin',
});

const accounts: UserAccount[] = [student, squatter];

type Handler = (req: unknown, res: unknown) => Promise<void>;

// Calls the route the router mounted, with plain objects for the request and
// the response: no server, no network.
const loginAs = async (
  role: string,
  flags: { demoHost: string; domain: string },
  to = '/fr',
) => {
  const queries: FakeQuery[] = [];
  const dependencies = {
    postgres: {
      exec: async (query: FakeQuery) => {
        queries.push(query);
        const sqlText = (query.strings ?? []).join('?');
        if (!sqlText.includes('SELECT * FROM users.accounts')) return [];
        return accounts.filter((a) => (query.args ?? []).includes(a.username));
      },
    },
  } as unknown as Dependencies;

  const router = Router();
  createRestDemoAccountsRoutes(dependencies, router, flags);
  const layer = (
    router.stack as Array<{
      route?: { path: string; stack: Array<{ handle: Handler }> };
    }>
  ).find((l) => l.route?.path === '/demo/login-as/:role');

  // The visitor's own session, replaced by a new one on a demo login
  const req = {
    params: { role },
    query: { to },
    session: { uid: 'uid-visitor' } as Record<string, unknown>,
  };
  req.session.regenerate = (callback: (error?: unknown) => void) => {
    req.session = {};
    callback();
  };

  const result = {
    location: null as string | null,
    queries,
    session: () => req.session,
    status: 0,
  };
  if (!layer?.route) return { ...result, status: 404 };

  const res = {
    json: () => res,
    redirect: (status: number, location: string) => {
      result.status = status;
      result.location = location;
    },
    status: (status: number) => {
      result.status = status;
      return res;
    },
  };
  const handle = layer.route.stack[0]?.handle;
  await handle?.(req, res);
  return result;
};

const on = { demoHost: HOST, domain: HOST };

// In-memory services for the account logic
const fakeServices = (existing: UserAccount[] = []) => {
  const users = [...existing];
  const calls: string[] = [];
  const services = {
    cancelDeletion: async (uid: string) => {
      calls.push(`cancelDeletion ${uid}`);
    },
    changePermission: async ({ permissions }: { permissions: string[] }) => {
      calls.push(`changePermission ${permissions.length}`);
    },
    changeRole: async (options: { professorId?: string | null }) => {
      calls.push(`changeRole ${options.professorId}`);
    },
    getUser: async ({ username }: { username: string }) =>
      users.find((u) => u.username === username) ?? null,
    newUser: async (options: {
      contributorId?: string;
      permissions?: UserPermission[];
      username: string;
    }) => {
      calls.push(`newUser ${options.contributorId}`);
      const created = account({
        contributorId: options.contributorId,
        permissions: options.permissions ?? [],
        uid: `uid-${options.username}`,
        username: options.username,
      });
      users.push(created);
      return created;
    },
  } as unknown as DemoAccountServices;
  return { calls, services, users };
};

describe('demo accounts', () => {
  it('stays off unless DEMO_ACCOUNTS names this instance', async () => {
    assert.strictEqual(demoAccountsEnabled('', HOST), false);
    assert.strictEqual(demoAccountsEnabled('true', HOST), false);
    assert.strictEqual(demoAccountsEnabled('other.example', HOST), false);
    assert.strictEqual(demoAccountsEnabled(HOST, HOST), true);

    const res = await loginAs('student', { demoHost: 'true', domain: HOST });
    assert.strictEqual(res.status, 404);
    assert.strictEqual(res.session().uid, 'uid-visitor');
  });

  it('demotes the demo accounts and ends their sessions when the option is off', async () => {
    const res = await loginAs('student', { demoHost: '', domain: HOST });
    const demote = res.queries.find((q) =>
      (q.strings ?? []).join('?').includes('UPDATE users.accounts'),
    );
    assert.ok(demote);
    assert.ok((demote.args ?? []).includes('demo:%'));
    assert.match(
      (demote.strings ?? []).join('?'),
      /DELETE FROM users\.sessions WHERE uid IN \(SELECT uid FROM demo\)/,
    );
  });

  it('opens a new session in the demo account and goes back to the site', async () => {
    const res = await loginAs('student', on);
    assert.strictEqual(res.status, 302);
    assert.strictEqual(res.location, '/fr');
    assert.deepStrictEqual(res.session(), {
      permissions: [],
      role: 'student',
      uid: 'uid-demo-student',
    });
  });

  it('never takes over an account it did not create', async () => {
    const res = await loginAs('admin', on);
    assert.strictEqual(res.status, 409);
    assert.strictEqual(res.session().uid, 'uid-visitor');
  });

  it('refuses a role that is not a demo role', async () => {
    const res = await loginAs('contributor', on);
    assert.strictEqual(res.status, 404);
    assert.strictEqual(res.session().uid, 'uid-visitor');
  });

  it('creates the admin with every permission, marked as a demo account', async () => {
    const { calls, services } = fakeServices();
    const user = await createEnsureDemoAccount(services)('admin');
    assert.ok(user);
    assert.strictEqual(user.contributorId, 'demo:admin');
    assert.strictEqual(user.role, 'admin');
    assert.deepStrictEqual(user.permissions, Object.values(UserPermission));
    assert.deepStrictEqual(calls, ['newUser demo:admin', 'changeRole null']);
  });

  it('gives the professor no professor profile', async () => {
    const { calls, services } = fakeServices();
    const user = await createEnsureDemoAccount(services)('professor');
    assert.strictEqual(user?.role, 'professor');
    assert.strictEqual(user?.professorId, null);
    assert.ok(calls.includes('changeRole null'));
  });

  it('puts back the role, the permissions and a cancelled deletion', async () => {
    const { calls, services } = fakeServices([
      account({
        contributorId: 'demo:admin',
        deletionRequestedAt: new Date(),
        permissions: [],
        professorId: '1',
        role: UserRole.Student,
        uid: 'uid-demo-admin',
        username: 'demo-admin',
      }),
    ]);
    const user = await createEnsureDemoAccount(services)('admin');
    assert.strictEqual(user?.role, 'admin');
    assert.strictEqual(user?.professorId, null);
    assert.deepStrictEqual(calls, [
      'cancelDeletion uid-demo-admin',
      'changeRole null',
      `changePermission ${Object.values(UserPermission).length}`,
    ]);
  });

  it('refuses a name registered by someone else', async () => {
    const { calls, services } = fakeServices([squatter]);
    const user = await createEnsureDemoAccount(services)('admin');
    assert.strictEqual(user, null);
    assert.deepStrictEqual(calls, []);
  });

  it('reads the account again when a parallel first visit created it', async () => {
    const { services, users } = fakeServices();
    const created = account({
      contributorId: 'demo:student',
      uid: 'uid-demo-student',
      username: 'demo-student',
    });
    services.newUser = async () => {
      users.push(created);
      throw new Error('duplicate key value violates unique constraint');
    };
    const user = await createEnsureDemoAccount(services)('student');
    assert.strictEqual(user?.uid, 'uid-demo-student');
  });

  it('only redirects to a path on this site', () => {
    assert.strictEqual(safeRedirect('/fr/courses'), '/fr/courses');
    assert.strictEqual(safeRedirect('//evil.example'), '/');
    assert.strictEqual(safeRedirect('https://evil.example'), '/');
    assert.strictEqual(safeRedirect('/\\evil.example'), '/');
    assert.strictEqual(safeRedirect(undefined), '/');
  });
});
