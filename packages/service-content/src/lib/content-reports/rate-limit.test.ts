/// <reference types="mocha" />

import assert from 'node:assert';

import { createRateLimiter } from './rate-limit.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const setup = () => {
  let time = 0;
  const limiter = createRateLimiter(
    [
      { max: 2, windowMs: HOUR },
      { max: 3, windowMs: DAY },
    ],
    () => time,
  );
  const take = (key: string) => {
    if (!limiter.allows(key)) {
      return false;
    }
    limiter.hit(key);
    return true;
  };
  return {
    advance: (ms: number) => {
      time += ms;
    },
    limiter,
    take,
  };
};

describe('content reports: rate limits', () => {
  it('stops a key at the hourly limit, until the hour is over', () => {
    const { advance, take } = setup();

    assert.equal(take('a'), true);
    assert.equal(take('a'), true);
    assert.equal(take('a'), false);

    advance(HOUR);
    assert.equal(take('a'), true);
  });

  it('stops a key at the daily limit, across hours', () => {
    const { advance, take } = setup();

    take('a');
    take('a');
    advance(HOUR);
    assert.equal(take('a'), true);
    advance(HOUR);
    assert.equal(take('a'), false, 'the day allows three');

    advance(DAY);
    assert.equal(take('a'), true);
  });

  it('counts each key on its own', () => {
    const { take } = setup();

    take('a');
    take('a');
    assert.equal(take('a'), false);
    assert.equal(take('b'), true);
  });

  it('forgets the keys whose windows are all over', () => {
    const { advance, limiter, take } = setup();

    take('a');
    take('b');
    assert.equal(limiter.size(), 2);

    advance(DAY);
    take('c');
    assert.equal(limiter.size(), 1);
  });
});
