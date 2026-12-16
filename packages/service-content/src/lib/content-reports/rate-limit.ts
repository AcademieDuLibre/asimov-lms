// Fixed-window rate limits, kept in memory (one process).

export interface RateLimit {
  windowMs: number;
  max: number;
}

export interface RateLimiter {
  /** True when one more hit fits in every window of this key. */
  allows: (key: string) => boolean;
  /** Counts one hit in every window of this key. */
  hit: (key: string) => void;
  /** Number of keys held, for tests. */
  size: () => number;
}

interface Window {
  start: number;
  count: number;
}

export const createRateLimiter = (
  limits: RateLimit[],
  now: () => number = Date.now,
): RateLimiter => {
  const windows = new Map<string, Window[]>();
  const longest = Math.max(...limits.map((limit) => limit.windowMs));
  let lastSweep = now();

  // Forget the keys whose every window is over.
  const sweep = (time: number) => {
    if (time - lastSweep < longest) {
      return;
    }
    lastSweep = time;
    for (const [key, list] of windows) {
      if (list.every((w, i) => time - w.start >= limits[i].windowMs)) {
        windows.delete(key);
      }
    }
  };

  const current = (key: string) => {
    const time = now();
    sweep(time);

    let list = windows.get(key);
    if (!list) {
      list = limits.map(() => ({ count: 0, start: time }));
      windows.set(key, list);
    }

    for (const [i, limit] of limits.entries()) {
      if (time - list[i].start >= limit.windowMs) {
        list[i] = { count: 0, start: time };
      }
    }

    return list;
  };

  return {
    allows: (key) => current(key).every((w, i) => w.count < limits[i].max),
    hit: (key) => {
      for (const w of current(key)) {
        w.count += 1;
      }
    },
    size: () => windows.size,
  };
};
