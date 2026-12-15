import {
  contentReportChallengeSchema,
  createContentReportInputSchema,
  createContentReportOutputSchema,
  listContentReportsInputSchema,
  listContentReportsOutputSchema,
  setContentReportStatusInputSchema,
} from '@blms/schemas';
import {
  type ContentReportGuard,
  createContentReportGuard,
  createCreateContentReport,
  createListContentReports,
  createSetContentReportStatus,
} from '@blms/service-content';
import type {
  ContentReportChallenge,
  CreateContentReportOutput,
  EnvConfig,
  ListContentReportsOutput,
} from '@blms/types';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';

import { adminProcedure } from '#src/procedures/protected.js';

import { publicProcedure } from '#src/procedures/public.js';
import { createTRPCRouter } from '#src/trpc/index.js';
import type { Parser } from '#src/trpc/types.js';

// Readers' reports of an error on a page, often a chapter, served only when
// `contentReports` is on (`CONTENT_REPORTS`), otherwise NOT_FOUND. Anyone may
// report: a reader who is not logged in first solves a proof-of-work
// challenge. Rate limits, the spent challenges and the IP salt live in this
// process's memory.

let guard: ContentReportGuard | undefined;

const getGuard = (
  config: Pick<EnvConfig, 'contentReports' | 'contentReportsSecret'>,
) => {
  if (!config.contentReports) {
    throw new TRPCError({ code: 'NOT_FOUND' });
  }
  if (!guard && !config.contentReportsSecret) {
    console.warn(
      '[content reports] CONTENT_REPORTS_SECRET is unset: challenges are signed with a secret of this process only',
    );
  }
  guard ??= createContentReportGuard({ secret: config.contentReportsSecret });
  return guard;
};

/**
 * The client's IP for the per-IP limits. Under `trust proxy` = true,
 * Express's `req.ip` is the left-most `X-Forwarded-For` address, which the
 * client may write itself. With `hops` proxies in front of the API, each
 * appending the address it received the request from, the address `hops`
 * places from the right of the chain (the peer last) is the one the
 * outermost proxy saw. The API must then be reachable only through them.
 */
export const reportClientIp = (
  req: {
    /** Express's `req.ip`. */
    ip?: string | undefined;
    /** The `X-Forwarded-For` header(s). */
    forwardedFor?: string | string[] | undefined;
    /** The address of the connection's peer. */
    peer?: string | undefined;
  },
  hops: number,
): string | undefined => {
  if (!hops) {
    return req.ip;
  }
  const forwarded = req.forwardedFor ?? [];
  const chain = [
    ...(Array.isArray(forwarded) ? forwarded : [forwarded])
      .flatMap((header) => header.split(','))
      .map((address) => address.trim())
      .filter(Boolean),
    req.peer,
  ].filter((address): address is string => Boolean(address));

  return chain[Math.max(chain.length - 1 - hops, 0)];
};

const challengeProcedure = publicProcedure
  .output<Parser<ContentReportChallenge>>(contentReportChallengeSchema)
  .query(({ ctx }) => getGuard(ctx.dependencies.config).challenge());

const createReportProcedure = publicProcedure
  .input(createContentReportInputSchema)
  .output<Parser<CreateContentReportOutput>>(createContentReportOutputSchema)
  .mutation(({ ctx, input }) => {
    const { config } = ctx.dependencies;
    const createContentReport = createCreateContentReport(
      ctx.dependencies,
      getGuard(config),
    );

    return createContentReport(input, {
      ip: reportClientIp(
        {
          ip: ctx.req.ip,
          forwardedFor: ctx.req.headers?.['x-forwarded-for'],
          peer: ctx.req.socket?.remoteAddress,
        },
        config.contentReportsProxyHops,
      ),
      userId: ctx.user?.uid,
    });
  });

// The review side, for admins: the reports by view, and a change of status
// kept in the report's history.

const listReportsProcedure = adminProcedure
  .input(listContentReportsInputSchema)
  .output<Parser<ListContentReportsOutput>>(listContentReportsOutputSchema)
  .query(({ ctx, input }) => createListContentReports(ctx.dependencies)(input));

const setReportStatusProcedure = adminProcedure
  .input(setContentReportStatusInputSchema)
  .output<Parser<void>>(z.void())
  .mutation(async ({ ctx, input }) => {
    const changed = await createSetContentReportStatus(ctx.dependencies)(
      input,
      ctx.user.uid,
    );
    if (!changed) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'No such report' });
    }
  });

export const contentReportsRouter = createTRPCRouter({
  contentReports: createTRPCRouter({
    challenge: challengeProcedure,
    create: createReportProcedure,
    list: listReportsProcedure,
    setStatus: setReportStatusProcedure,
  }),
});
