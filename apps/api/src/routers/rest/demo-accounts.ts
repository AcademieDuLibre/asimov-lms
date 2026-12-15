// Demo accounts for a preview instance, off unless DEMO_ACCOUNTS names DOMAIN

import { randomBytes } from 'node:crypto';
import { UserPermission, UserRole } from '@blms/constants';
import { sql } from '@blms/database';
import {
  createCancelAccountDeletion,
  createChangePermission,
  createChangeRole,
  createGetUserByUsername,
  createNewCredentialsUser,
} from '@blms/service-user';
import type { UserAccount } from '@blms/types';
import type { Router } from 'express';

import type { Dependencies } from '#src/dependencies.js';

/** The roles a demo visitor can step into, and the role of each account. */
export const DEMO_ROLES = {
  student: UserRole.Student,
  professor: UserRole.Professor,
  admin: UserRole.Admin,
  superadmin: UserRole.Superadmin,
} as const;

type DemoRole = keyof typeof DEMO_ROLES;

export const isDemoRole = (value: string): value is DemoRole =>
  Object.hasOwn(DEMO_ROLES, value);

/**
 * Marks an account this route created. Registration cannot produce it: a
 * contributor id given at sign-up is two BIP39 words joined by a dash.
 */
const DEMO_MARKER_PREFIX = 'demo:';

export const demoMarker = (key: DemoRole) => `${DEMO_MARKER_PREFIX}${key}`;

/** Only a path on this site: no scheme, no host, no protocol-relative URL. */
export const safeRedirect = (value: unknown): string => {
  if (typeof value !== 'string') return '/';
  if (!value.startsWith('/') || value.startsWith('//')) return '/';
  if (value.includes('\\')) return '/';
  return value;
};

/**
 * The route exists only when `DEMO_ACCOUNTS` names this instance's own
 * `DOMAIN`: a bare `true` or a value copied from another instance turns
 * nothing on.
 */
export const demoAccountsEnabled = (demoHost: string, domain: string) =>
  demoHost !== '' && demoHost === domain;

/**
 * With the option off, the demo accounts lose their role and their access,
 * and their open sessions end (a session carries its role). On an instance
 * that never had demo accounts, nothing matches and nothing is written.
 */
const demoteDemoAccountsQuery = () => sql`
  WITH demo AS (
    SELECT uid FROM users.accounts
    WHERE contributor_id LIKE ${`${DEMO_MARKER_PREFIX}%`}
  ),
  ended AS (
    DELETE FROM users.sessions WHERE uid IN (SELECT uid FROM demo)
  )
  UPDATE users.accounts
  SET
    role = ${UserRole.Student},
    permissions = '{}',
    professor_id = NULL,
    password_hash = NULL,
    email = NULL
  WHERE uid IN (SELECT uid FROM demo);
`;

const samePermissions = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((permission) => b.includes(permission));

export interface DemoAccountServices {
  cancelDeletion: ReturnType<typeof createCancelAccountDeletion>;
  changePermission: ReturnType<typeof createChangePermission>;
  changeRole: ReturnType<typeof createChangeRole>;
  getUser: ReturnType<typeof createGetUserByUsername>;
  newUser: ReturnType<typeof createNewCredentialsUser>;
}

/**
 * Creates the demo account of a role, or puts it back in its demo state.
 * Returns null when the name belongs to an account this route did not create.
 */
export const createEnsureDemoAccount =
  (services: DemoAccountServices) =>
  async (key: DemoRole): Promise<UserAccount | null> => {
    const username = `demo-${key}`;
    const contributorId = demoMarker(key);
    const role = DEMO_ROLES[key];
    const permissions: UserPermission[] =
      key === 'admin' ? Object.values(UserPermission) : [];

    let user = await services.getUser({ username });

    if (!user) {
      user = await services
        .newUser({
          contributorId,
          email: null,
          password: randomBytes(24).toString('base64url'),
          permissions,
          university: null,
          username,
        })
        .catch(async (error: unknown) => {
          // Two first visits at once: the other one created the account
          const created = await services.getUser({ username });
          if (!created) throw error;
          return created;
        });
    }

    // A name someone registered is never taken over
    if (user.contributorId !== contributorId) return null;

    // A visitor who tried account deletion gets the account back
    if (user.deletionRequestedAt) {
      await services.cancelDeletion(user.uid);
    }

    // No professor profile: a real professor's courses and students stay theirs
    if (user.role !== role || user.professorId !== null) {
      await services.changeRole({ professorId: null, role, uid: user.uid });
    }

    if (!samePermissions(user.permissions ?? [], permissions)) {
      await services.changePermission({ permissions, uid: user.uid });
    }

    return {
      ...user,
      deletionRequestedAt: null,
      permissions,
      professorId: null,
      role,
    };
  };

export const createRestDemoAccountsRoutes = (
  dependencies: Dependencies,
  router: Router,
  flags: { demoHost: string; domain: string },
) => {
  if (!demoAccountsEnabled(flags.demoHost, flags.domain)) {
    dependencies.postgres.exec(demoteDemoAccountsQuery()).catch((error) => {
      console.error('Demo accounts could not be demoted:', error);
    });
    return router;
  }

  console.warn(
    `[demo] DEMO_ACCOUNTS is on for ${flags.domain}: anyone who reaches ` +
      'this instance can open an admin or superadmin session. Never on an ' +
      'instance with real users, real email sending or real secrets.',
  );

  const ensureAccount = createEnsureDemoAccount({
    cancelDeletion: createCancelAccountDeletion(dependencies),
    changePermission: createChangePermission(dependencies),
    changeRole: createChangeRole(dependencies),
    getUser: createGetUserByUsername(dependencies),
    newUser: createNewCredentialsUser(dependencies),
  });

  router.get('/demo/login-as/:role', async (req, res) => {
    const key = req.params.role;
    if (!isDemoRole(key)) {
      res.status(404).json({ message: 'Unknown demo role' });
      return;
    }

    try {
      const user = await ensureAccount(key);
      if (!user) {
        res.status(409).json({ message: 'Demo account name already taken' });
        return;
      }

      // A new session: nothing of the visitor's own session carries over
      await new Promise<void>((resolve, reject) => {
        req.session.regenerate((error) => (error ? reject(error) : resolve()));
      });
      req.session.uid = user.uid;
      req.session.role = user.role;
      req.session.permissions = user.permissions ?? null;
      res.redirect(302, safeRedirect(req.query.to));
    } catch (error) {
      console.error('Demo account unavailable:', error);
      res.status(500).json({ message: 'Demo account unavailable' });
    }
  });

  return router;
};
