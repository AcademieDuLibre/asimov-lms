import { randomUUID } from 'node:crypto';

import { firstRow } from '@blms/database';
import type { CreateContentReportInput } from '@blms/types';

import type { Dependencies } from '../../dependencies.js';
import {
  incrementDuplicateContentReportQuery,
  insertContentReportQuery,
} from '../queries/content-reports.js';
import type {
  ContentReportCaller,
  ContentReportGuard,
} from './content-report-guard.js';

const orNull = (value: string | undefined) => value?.trim() || null;

/**
 * Stores a reader's report of an error on a page, often a chapter. The same
 * passage reported again while its report is open, with no details and no
 * email, adds one to that report's count; with either, it is a report of its
 * own, so nothing the reader wrote is lost.
 */
export const createCreateContentReport = (
  { postgres }: Pick<Dependencies, 'postgres'>,
  guard: ContentReportGuard,
) => {
  return async (
    input: CreateContentReportInput,
    caller: ContentReportCaller,
  ): Promise<{ id: string }> => {
    // Honeypot filled in: a bot. It is told all went well, nothing is kept.
    if (input.website) {
      return { id: randomUUID() };
    }

    const { ipHash } = guard.admit(caller, input.proof);

    const contentHash = orNull(input.contentHash);
    const details = orNull(input.details);
    const email = orNull(input.email);

    if (input.passage && !details && !email) {
      const existing = await postgres
        .exec(
          incrementDuplicateContentReportQuery({
            chapterId: input.chapterId ?? null,
            contentHash,
            kind: input.kind,
            page: input.page,
            passageText: input.passage.text,
          }),
        )
        .then(firstRow);

      if (existing) {
        return { id: existing.id };
      }
    }

    const created = await postgres
      .exec(
        insertContentReportQuery({
          chapterId: input.chapterId ?? null,
          contentHash,
          courseId: input.courseId ?? null,
          details,
          device: input.device,
          email,
          ipHash,
          kind: input.kind,
          language: input.language.toLowerCase(),
          page: input.page,
          passageAfter: input.passage?.after ?? null,
          passageBefore: input.passage?.before ?? null,
          passageText: input.passage?.text ?? null,
          userId: caller.userId ?? null,
        }),
      )
      .then(firstRow);

    if (!created) {
      throw new Error('Content report not stored');
    }

    return { id: created.id };
  };
};
