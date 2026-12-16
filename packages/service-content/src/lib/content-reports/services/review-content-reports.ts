import { firstRow } from '@blms/database';
import type {
  ContentReportRow,
  ListContentReportsInput,
  ListContentReportsOutput,
  SetContentReportStatusInput,
} from '@blms/types';

import type { Dependencies } from '../../dependencies.js';
import {
  CONTENT_REPORT_VIEW_STATUSES,
  type ContentReportListRow,
  countContentReportsQuery,
  listContentReportsQuery,
  setContentReportStatusQuery,
} from '../queries/content-reports.js';

/** The most reports a view shows at once. */
export const CONTENT_REPORTS_LIST_MAX = 500;

const toRow = ({
  passageText,
  passageBefore,
  passageAfter,
  ...row
}: ContentReportListRow): ContentReportRow =>
  ({
    ...row,
    passage: passageText
      ? {
          text: passageText,
          before: passageBefore ?? '',
          after: passageAfter ?? '',
        }
      : null,
  }) as ContentReportRow;

/**
 * The review side, for admins: the reports of a view (open, fixed, closed
 * or all), newest first, and how many each view holds.
 */
export const createListContentReports = ({
  postgres,
}: Pick<Dependencies, 'postgres'>) => {
  return async ({
    view,
  }: ListContentReportsInput): Promise<ListContentReportsOutput> => {
    const [rows, statusCounts] = await Promise.all([
      postgres.exec(
        listContentReportsQuery(
          CONTENT_REPORT_VIEW_STATUSES[view],
          CONTENT_REPORTS_LIST_MAX,
        ),
      ),
      postgres.exec(countContentReportsQuery()),
    ]);

    const countOf = (statuses: readonly string[]) =>
      statusCounts
        .filter(({ status }) => statuses.includes(status))
        .reduce((sum, { count }) => sum + count, 0);

    return {
      reports: rows.map(toRow),
      counts: {
        open: countOf(CONTENT_REPORT_VIEW_STATUSES.open),
        fixed: countOf(CONTENT_REPORT_VIEW_STATUSES.fixed),
        closed: countOf(CONTENT_REPORT_VIEW_STATUSES.closed),
        all: countOf(CONTENT_REPORT_VIEW_STATUSES.all),
      },
    };
  };
};

/**
 * Sets a report's status, by an admin, and keeps the change in the report's
 * history. False if there is no such report.
 */
export const createSetContentReportStatus = ({
  postgres,
}: Pick<Dependencies, 'postgres'>) => {
  return async (
    { id, status, note }: SetContentReportStatusInput,
    byUserId: string | null,
  ): Promise<boolean> => {
    const changed = await postgres
      .exec(
        setContentReportStatusQuery({
          id,
          status,
          byUserId,
          note: note?.trim() || null,
        }),
      )
      .then(firstRow);
    return Boolean(changed);
  };
};
