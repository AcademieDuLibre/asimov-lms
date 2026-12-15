import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from 'node:crypto';

import type { ContentReportChallenge, ContentReportProof } from '@blms/types';

// Proof of work in the ALTCHA format: the server picks a secret number, the
// browser finds it again by brute force (sha256(salt + number) === challenge)
// and sends it back. The signature proves the challenge was issued here, so no
// state is kept per challenge until one is solved.

export type ProofCheck = 'ok' | 'invalid' | 'expired' | 'replayed';

export interface ProofOfWorkOptions {
  secret: string | Buffer;
  maxNumber?: number;
  ttlMs?: number;
  now?: () => number;
}

export interface ProofOfWork {
  createChallenge: () => ContentReportChallenge;
  verify: (proof: ContentReportProof) => ProofCheck;
}

// The salt is ours: random hex, its expiry, and a closing `&` so that digits
// moved from the number to the end of the salt cannot change the expiry.
const SALT_PATTERN = /^[\da-f]{24}\?expires=(\d{1,12})&$/;

const sha256 = (value: string) =>
  createHash('sha256').update(value).digest('hex');

const sameText = (a: string, b: string) => {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
};

export const createProofOfWork = ({
  secret,
  maxNumber = 50_000,
  ttlMs = 10 * 60 * 1000,
  now = Date.now,
}: ProofOfWorkOptions): ProofOfWork => {
  const sign = (challenge: string) =>
    createHmac('sha256', secret).update(challenge).digest('hex');

  // Solved challenges, until they expire: each one is accepted once.
  const used = new Map<string, number>();

  const sweep = () => {
    const time = now();
    for (const [challenge, expiresAt] of used) {
      if (expiresAt <= time) {
        used.delete(challenge);
      }
    }
  };

  const createChallenge = (): ContentReportChallenge => {
    const expires = Math.floor((now() + ttlMs) / 1000);
    const salt = `${randomBytes(12).toString('hex')}?expires=${expires}&`;
    const challenge = sha256(`${salt}${randomInt(0, maxNumber + 1)}`);

    return {
      algorithm: 'SHA-256',
      challenge,
      maxnumber: maxNumber,
      salt,
      signature: sign(challenge),
    };
  };

  const verify = (proof: ContentReportProof): ProofCheck => {
    if (proof.algorithm !== 'SHA-256') {
      return 'invalid';
    }

    if (!sameText(sign(proof.challenge), proof.signature)) {
      return 'invalid';
    }

    const match = SALT_PATTERN.exec(proof.salt);
    if (!match) {
      return 'invalid';
    }

    if (!sameText(sha256(`${proof.salt}${proof.number}`), proof.challenge)) {
      return 'invalid';
    }

    const expiresAt = Number(match[1]) * 1000;
    if (expiresAt <= now()) {
      return 'expired';
    }

    sweep();
    if (used.has(proof.challenge)) {
      return 'replayed';
    }
    used.set(proof.challenge, expiresAt);

    return 'ok';
  };

  return { createChallenge, verify };
};
