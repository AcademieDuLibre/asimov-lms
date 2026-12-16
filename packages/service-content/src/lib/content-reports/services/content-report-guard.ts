import { randomBytes } from 'node:crypto';

import type { ContentReportChallenge, ContentReportProof } from '@blms/types';
import { TRPCError } from '@trpc/server';

import { createDailyIpHasher } from '../ip-hash.js';
import { createProofOfWork } from '../proof-of-work.js';
import { createRateLimiter, type RateLimit } from '../rate-limit.js';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export interface ContentReportLimits {
  anonymous: RateLimit[];
  member: RateLimit[];
  global: RateLimit[];
}

export const defaultContentReportLimits: ContentReportLimits = {
  anonymous: [
    { max: 10, windowMs: HOUR_MS },
    { max: 50, windowMs: DAY_MS },
  ],
  global: [{ max: 500, windowMs: HOUR_MS }],
  member: [
    { max: 30, windowMs: HOUR_MS },
    { max: 150, windowMs: DAY_MS },
  ],
};

export interface ContentReportGuardOptions {
  /**
   * Signs the proof-of-work challenges. Without one, a random secret is drawn
   * for this process: enough for a single API process, but challenges issued
   * by one process are refused by another, and by the same after a restart.
   */
  secret?: string | null;
  limits?: ContentReportLimits;
  now?: () => number;
}

export interface ContentReportCaller {
  /** The logged-in user, if any. */
  userId?: string;
  /** The client IP, as the proxy reports it. Hashed, never kept. */
  ip?: string;
}

export interface ContentReportGuard {
  challenge: () => ContentReportChallenge;
  /**
   * Lets a report through or throws: rate limits for everyone, and a solved
   * challenge for a caller who is not logged in. Returns the day's IP hash.
   */
  admit: (
    caller: ContentReportCaller,
    proof?: ContentReportProof,
  ) => { ipHash: string | null };
}

const GLOBAL_KEY = 'all';

export const createContentReportGuard = ({
  secret,
  limits = defaultContentReportLimits,
  now = Date.now,
}: ContentReportGuardOptions = {}): ContentReportGuard => {
  const proofOfWork = createProofOfWork({
    now,
    secret: secret || randomBytes(32),
  });
  const hashIp = createDailyIpHasher(now);
  const anonymous = createRateLimiter(limits.anonymous, now);
  const member = createRateLimiter(limits.member, now);
  const global = createRateLimiter(limits.global, now);

  const admit: ContentReportGuard['admit'] = ({ userId, ip }, proof) => {
    const ipHash = ip ? hashIp(ip) : null;
    const limiter = userId ? member : anonymous;
    const key = userId ? `user:${userId}` : `ip:${ipHash ?? 'unknown'}`;

    if (!global.allows(GLOBAL_KEY) || !limiter.allows(key)) {
      throw new TRPCError({
        code: 'TOO_MANY_REQUESTS',
        message: 'Too many reports, please try again later',
      });
    }

    // The proof before the limits are charged: a request without a solved
    // challenge costs nothing to send, so it must not spend anyone's budget.
    if (!userId) {
      if (!proof) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'A solved challenge is required',
        });
      }

      const check = proofOfWork.verify(proof);
      if (check !== 'ok') {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: `Challenge ${check}`,
        });
      }
    }

    global.hit(GLOBAL_KEY);
    limiter.hit(key);

    return { ipHash };
  };

  return { admit, challenge: proofOfWork.createChallenge };
};
