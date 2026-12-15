import { sql } from '@blms/database';

export interface DuplicateKey {
  page: string;
  chapterId: string | null;
  kind: string;
  contentHash: string | null;
  passageText: string;
}

/**
 * Counts one more reader on the open report (new, triaged or accepted) of the
 * same passage, if there is one, and returns its id. On a chapter the
 * chapter is the place (its path changes with the language); elsewhere the
 * page is.
 */
export const incrementDuplicateContentReportQuery = ({
  page,
  chapterId,
  kind,
  contentHash,
  passageText,
}: DuplicateKey) => {
  return sql<Array<{ id: string }>>`
    UPDATE content.content_reports
    SET count = count + 1, updated_at = NOW()
    WHERE id = (
      SELECT id FROM content.content_reports
      WHERE chapter_id IS NOT DISTINCT FROM ${chapterId}::text
        AND (${chapterId}::text IS NOT NULL OR page = ${page})
        AND kind = ${kind}
        AND content_hash IS NOT DISTINCT FROM ${contentHash}::text
        AND passage_text = ${passageText}
        AND status IN ('new', 'triaged', 'accepted')
      ORDER BY created_at
      LIMIT 1
    )
    RETURNING id
  `;
};

export interface NewContentReport {
  page: string;
  courseId: string | null;
  chapterId: string | null;
  language: string;
  kind: string;
  passageText: string | null;
  passageBefore: string | null;
  passageAfter: string | null;
  details: string | null;
  email: string | null;
  contentHash: string | null;
  device: string;
  userId: string | null;
  ipHash: string | null;
}

export const insertContentReportQuery = (report: NewContentReport) => {
  return sql<Array<{ id: string }>>`
    INSERT INTO content.content_reports (
      page, course_id, chapter_id, language, kind,
      passage_text, passage_before, passage_after,
      details, email, content_hash, device,
      user_id, ip_hash
    )
    VALUES (
      ${report.page}, ${report.courseId}, ${report.chapterId},
      ${report.language}, ${report.kind},
      ${report.passageText}, ${report.passageBefore}, ${report.passageAfter},
      ${report.details}, ${report.email}, ${report.contentHash},
      ${report.device},
      ${report.userId}, ${report.ipHash}
    )
    RETURNING id
  `;
};

/** The statuses each view of the review side shows. */
export const CONTENT_REPORT_VIEW_STATUSES = {
  open: ['new', 'triaged', 'accepted'],
  fixed: ['fixed'],
  closed: ['duplicate', 'rejected', 'spam'],
  all: ['new', 'triaged', 'accepted', 'fixed', 'duplicate', 'rejected', 'spam'],
} as const;

export interface ContentReportListRow {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  status: string;
  page: string;
  courseId: string | null;
  chapterId: string | null;
  courseName: string | null;
  chapterTitle: string | null;
  language: string;
  kind: string;
  passageText: string | null;
  passageBefore: string | null;
  passageAfter: string | null;
  details: string | null;
  email: string | null;
  device: string;
  count: number;
}

/**
 * The reports in some statuses, newest first, with the course's name and
 * the chapter's title in the report's language when they still exist.
 */
export const listContentReportsQuery = (
  statuses: readonly string[],
  limit: number,
) => {
  return sql<ContentReportListRow[]>`
    SELECT
      r.id, r.created_at, r.updated_at, r.status, r.page,
      r.course_id, r.chapter_id, cl.name AS course_name,
      chl.title AS chapter_title, r.language, r.kind,
      r.passage_text, r.passage_before, r.passage_after,
      r.details, r.email, r.device, r.count
    FROM content.content_reports r
    LEFT JOIN content.courses_localized cl
      ON cl.course_id = r.course_id AND cl.language = r.language
    LEFT JOIN content.course_chapters_localized chl
      ON chl.chapter_id::text = r.chapter_id AND chl.language = r.language
    WHERE r.status = ANY(${[...statuses]})
    ORDER BY r.created_at DESC
    LIMIT ${limit}
  `;
};

/** How many reports hold each status. */
export const countContentReportsQuery = () => {
  return sql<Array<{ status: string; count: number }>>`
    SELECT status, COUNT(*)::int AS count
    FROM content.content_reports
    GROUP BY status
  `;
};

export interface ContentReportStatusChange {
  id: string;
  status: string;
  byUserId: string | null;
  note: string | null;
}

/**
 * Sets a report's status and writes the change to its history, in one
 * statement; the status it already has changes nothing. Returns the report's
 * id, or nothing if there is no such report.
 */
export const setContentReportStatusQuery = ({
  id,
  status,
  byUserId,
  note,
}: ContentReportStatusChange) => {
  return sql<Array<{ id: string }>>`
    WITH previous AS (
      SELECT id, status FROM content.content_reports
      WHERE id = ${id}
      FOR UPDATE
    ),
    changed AS (
      UPDATE content.content_reports r
      SET status = ${status}, updated_at = NOW()
      FROM previous
      WHERE r.id = previous.id AND previous.status <> ${status}
    ),
    logged AS (
      INSERT INTO content.content_report_events
        (report_id, from_status, to_status, by_user_id, note)
      SELECT id, status, ${status}, ${byUserId}, ${note}
      FROM previous
      WHERE status <> ${status}
    )
    SELECT id FROM previous
  `;
};
