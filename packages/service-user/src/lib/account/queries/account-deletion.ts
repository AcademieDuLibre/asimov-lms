// Account deletion
import { sql, type TransactionSql } from '@blms/database';
import type { AccountDeletionFeedback } from '@blms/types';

/** Close the account; a second request keeps the first date. */
export const requestAccountDeletionQuery = (uid: string) => {
  return sql<Array<{ email: string | null; username: string }>>`
    UPDATE users.accounts
    SET deletion_requested_at = COALESCE(deletion_requested_at, NOW())
    WHERE uid = ${uid}
    RETURNING email, username;
  `;
};

export const cancelAccountDeletionQuery = (uid: string) => {
  return sql<Array<{ uid: string }>>`
    UPDATE users.accounts
    SET deletion_requested_at = NULL
    WHERE uid = ${uid} AND deletion_requested_at IS NOT NULL
    RETURNING uid;
  `;
};

// Dated to the day only, so its time cannot pair it with the account's
export const saveAccountDeletionFeedbackQuery = (feedback: string) => {
  return sql`
    INSERT INTO users.account_deletion_feedback (feedback, created_at)
    VALUES (${feedback}, date_trunc('day', NOW()));
  `;
};

export const getAccountDeletionFeedbackQuery = () => {
  return sql<AccountDeletionFeedback[]>`
    SELECT id, created_at, feedback
    FROM users.account_deletion_feedback
    ORDER BY created_at DESC
    LIMIT 500;
  `;
};

export const getPendingAccountDeletionsQuery = () => {
  return sql<
    Array<{
      uid: string;
      username: string;
      displayName: string | null;
      email: string | null;
      deletionRequestedAt: Date;
    }>
  >`
    SELECT uid, username, display_name, email, deletion_requested_at
    FROM users.accounts
    WHERE deletion_requested_at IS NOT NULL
    ORDER BY deletion_requested_at
    LIMIT 500;
  `;
};

/** The accounts whose grace period is over. */
export const getAccountsToEraseQuery = (graceDays: number) => {
  return sql<Array<{ uid: string }>>`
    SELECT uid
    FROM users.accounts
    WHERE deletion_requested_at < NOW() - make_interval(days => ${graceDays});
  `;
};

/** A submitted assignment: its key in the storage is made from these. */
export interface ErasedSubmission {
  courseId: string;
  assignmentId: string;
  assignmentName: string | null;
  username: string;
}

/** What an erased account leaves in the storage, to remove after commit. */
export interface ErasedFiles {
  keys: string[];
  submissions: ErasedSubmission[];
}

/**
 * Erase an account, or nothing if it is no longer due: the account is locked
 * and checked again first, so a restore (or a second run) in the meantime
 * wins. The law requires a seller to keep its invoices, so the account's
 * payments move to a new anonymous account (no email, no password, nobody
 * can log in to it); the personal data its readers' reports keep is cleared;
 * then the account is deleted, and with it, by the foreign keys, everything
 * else that was its own. Returns the files it had in the storage.
 */
export const eraseAccount = async (
  tx: TransactionSql,
  uid: string,
  graceDays: number,
): Promise<ErasedFiles | null> => {
  const [account] = await tx<Array<{ email: string | null }>>`
    SELECT email
    FROM users.accounts
    WHERE uid = ${uid}
      AND deletion_requested_at < NOW() - make_interval(days => ${graceDays})
    FOR UPDATE;
  `;

  if (!account) {
    return null;
  }

  // Its picture, certificates, B-Cert files, CV and educator files
  const files = await tx<Array<{ path: string }>>`
    SELECT path FROM (
      SELECT 'user-files/' || picture AS path
      FROM users.accounts
      WHERE uid = ${uid}
      UNION ALL
      SELECT unnest(ARRAY[t.pdf_key, t.img_key])
      FROM users.exam_timestamps t
      WHERE t.uid = ${uid}
        OR t.exam_attempt_id IN (
          SELECT id FROM users.exam_attempts WHERE uid = ${uid}
        )
      UNION ALL
      SELECT unnest(ARRAY[b.pdf_key, b.img_key, b.txt_key, b.txt_ots_key])
      FROM users.b_certificate_timestamps b
      WHERE b.uid = ${uid}
      UNION ALL
      SELECT 'cvs/' || id
      FROM users.career_profiles
      WHERE uid = ${uid}
      UNION ALL
      SELECT 'contribute/cover/' || cover
      FROM content.educator_contents
      WHERE uid = ${uid}
      UNION ALL
      SELECT 'contribute/educator-content/' || f.path
      FROM content.educator_content_files f
      JOIN content.educator_contents c ON c.id = f.educator_content_id
      WHERE c.uid = ${uid}
    ) AS files
    WHERE path IS NOT NULL;
  `;

  const submissions = await tx<ErasedSubmission[]>`
    SELECT
      cp.course_id,
      cp.affected_assignment_id AS assignment_id,
      ca.name AS assignment_name,
      a.username
    FROM users.course_progress cp
    JOIN users.accounts a ON a.uid = cp.uid
    LEFT JOIN content.course_assignment ca
      ON ca.id = cp.affected_assignment_id
    WHERE cp.uid = ${uid} AND cp.affected_assignment_id IS NOT NULL;
  `;

  const [keeper] = await tx<Array<{ uid: string }>>`
    INSERT INTO users.accounts (username, contributor_id)
    SELECT 'deleted-' || md5(random()::text), 'deleted-' || md5(random()::text)
    WHERE EXISTS (SELECT 1 FROM users.course_payment WHERE uid = ${uid})
       OR EXISTS (SELECT 1 FROM users.event_payment WHERE uid = ${uid})
       OR EXISTS (SELECT 1 FROM users.general_payment WHERE uid = ${uid})
    RETURNING uid;
  `;

  if (keeper) {
    const to = keeper.uid;
    await tx`UPDATE users.course_payment SET uid = ${to} WHERE uid = ${uid};`;
    await tx`UPDATE users.event_payment SET uid = ${to} WHERE uid = ${uid};`;
    await tx`UPDATE users.general_payment SET uid = ${to} WHERE uid = ${uid};`;
  }

  // A report outlives its author (its user id is set to null), not the
  // author's address: also on the reports sent signed out with it
  await tx`
    UPDATE content.content_reports
    SET email = NULL, ip_hash = NULL
    WHERE user_id = ${uid}
      OR (${account.email}::text IS NOT NULL
        AND lower(email) = lower(${account.email}::text));
  `;

  await tx`DELETE FROM users.accounts WHERE uid = ${uid};`;

  return { keys: files.map(({ path }) => path), submissions };
};
