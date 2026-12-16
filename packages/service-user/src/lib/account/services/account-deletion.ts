// Account deletion. The user's request closes the account at once
// (logged out everywhere, login refused); its data is erased once the grace
// period is over, so a mistake can still be undone on request.
import { ACCOUNT_DELETION_GRACE_DAYS } from '@blms/constants';
import { asTransaction, firstRow } from '@blms/database';
import type {
  AccountDeletionFeedback,
  AccountDeletionResult,
  PendingAccountDeletion,
} from '@blms/types';
import { TRPCError } from '@trpc/server';

import type { Dependencies } from '#src/dependencies.js';

import {
  cancelAccountDeletionQuery,
  type ErasedFiles,
  eraseAccount,
  getAccountDeletionFeedbackQuery,
  getAccountsToEraseQuery,
  getPendingAccountDeletionsQuery,
  requestAccountDeletionQuery,
  saveAccountDeletionFeedbackQuery,
} from '../queries/account-deletion.js';
import { revokeSessionsQuery } from '../queries/revoke-sessions.js';

import { createSendEmail } from './email.js';

const DAY = 24 * 60 * 60 * 1000;

const eraseAfter = (requestedAt: Date) =>
  new Date(new Date(requestedAt).getTime() + ACCOUNT_DELETION_GRACE_DAYS * DAY);

/**
 * Where a user writes to have the deletion undone: `EMAIL_REPLY_TO` only,
 * never the sender, which may be a no-reply address.
 */
const contactAddress = ({ config }: Pick<Dependencies, 'config'>) =>
  config.email.replyTo;

export const createRequestAccountDeletion = (deps: Dependencies) => {
  const sendEmail = createSendEmail(deps);

  return async ({
    uid,
    feedback,
  }: {
    uid: string;
    feedback?: string;
  }): Promise<AccountDeletionResult> => {
    const account = await deps.postgres
      .exec(requestAccountDeletionQuery(uid))
      .then(firstRow);

    if (!account) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Account not found' });
    }

    await deps.postgres.exec(revokeSessionsQuery(uid));

    const said = feedback?.trim();
    if (said) {
      await deps.postgres.exec(saveAccountDeletionFeedbackQuery(said));
    }

    const contact = contactAddress(deps);

    // The email is written in the repository only, with the address to
    // write to: SendGrid has no template for it, so only SMTP sends it
    if (account.email && contact) {
      if (deps.config.email.transport === 'smtp') {
        // The account is closed whether or not the email leaves
        await sendEmail({
          data: {
            contact,
            days: ACCOUNT_DELETION_GRACE_DAYS,
            platform: deps.config.email.fromName ?? 'Plan ₿ Academy',
            username: account.username,
          },
          email: account.email,
          subject: 'Your account has been deleted',
          template: 'account-deleted',
        }).catch((error) => {
          console.error('Account deletion email not sent:', error);
        });
      } else {
        console.warn('Account deletion email not sent: SMTP only');
      }
    }

    return { contact };
  };
};

/** Undo a deletion still in its grace period (asked by the user, by email). */
export const createCancelAccountDeletion = ({ postgres }: Dependencies) => {
  return async (uid: string) => {
    const restored = await postgres
      .exec(cancelAccountDeletionQuery(uid))
      .then(firstRow);

    if (!restored) {
      throw new TRPCError({
        code: 'NOT_FOUND',
        message: 'No deletion to undo for this account',
      });
    }
  };
};

export const createGetPendingAccountDeletions = ({
  postgres,
}: Dependencies) => {
  return async (): Promise<PendingAccountDeletion[]> => {
    const rows = await postgres.exec(getPendingAccountDeletionsQuery());
    return rows.map((row) => ({
      ...row,
      eraseAfter: eraseAfter(row.deletionRequestedAt),
    }));
  };
};

export const createGetAccountDeletionFeedback = ({
  postgres,
}: Dependencies) => {
  return (): Promise<AccountDeletionFeedback[]> =>
    postgres.exec(getAccountDeletionFeedbackQuery());
};

/**
 * The key of a submission uploaded before keys were derived by the server:
 * the academy named it `<assignment>_<username>.pdf`, both formatted as
 * `formatNameForURL` (`@blms/shared`) does.
 */
const legacySubmissionName = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');

/** Every key an erased account may have in the storage. */
export const erasedFileKeys = (uid: string, files: ErasedFiles) => [
  ...files.keys,
  ...files.submissions.flatMap(
    ({ courseId, assignmentId, assignmentName, username }) => {
      const folder = `course-assignments/${courseId}/submitted`;
      const legacy = [assignmentName ?? '', username]
        .map(legacySubmissionName)
        .join('_');
      return [
        `${folder}/${assignmentId}/${uid}.pdf`,
        `${folder}/${legacy}.pdf`,
      ];
    },
  ),
];

/** Erase the accounts whose grace period is over; returns how many. */
export const createEraseDeletedAccounts = ({ postgres, s3 }: Dependencies) => {
  return async () => {
    const accounts = await postgres.exec(
      getAccountsToEraseQuery(ACCOUNT_DELETION_GRACE_DAYS),
    );

    let erased = 0;
    for (const { uid } of accounts) {
      // Checked again under a lock: restored meanwhile, it is kept whole
      const files = await postgres.begin((tx) =>
        eraseAccount(asTransaction(tx), uid, ACCOUNT_DELETION_GRACE_DAYS),
      );
      if (!files) continue;
      erased += 1;

      // Once the rows are gone, the files they pointed to
      for (const key of erasedFileKeys(uid, files)) {
        try {
          await s3.delete(key);
        } catch (error) {
          console.error('Failed to delete a file of', uid, key, error);
        }
      }
    }

    return erased;
  };
};
