import { createHash, randomBytes } from 'node:crypto';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Hashes a client IP with a random salt drawn again every day (UTC) and never
 * stored: a hash can be compared with the same day's, the IP cannot be found
 * back from it, and hashes of two different days cannot be linked.
 */
export const createDailyIpHasher = (now: () => number = Date.now) => {
  let day = -1;
  let salt = randomBytes(32);

  return (ip: string) => {
    const today = Math.floor(now() / DAY_MS);
    if (today !== day) {
      day = today;
      salt = randomBytes(32);
    }

    return createHash('sha256').update(salt).update(ip).digest('hex');
  };
};
