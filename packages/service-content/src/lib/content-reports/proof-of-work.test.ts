/// <reference types="mocha" />

import assert from 'node:assert';
import { createHash, createHmac } from 'node:crypto';

import type { ContentReportChallenge, ContentReportProof } from '@blms/types';

import { createProofOfWork } from './proof-of-work.js';

const SECRET = 'test secret';
const MAX_NUMBER = 2000;

const sha256 = (value: string) =>
  createHash('sha256').update(value).digest('hex');

// What the ALTCHA widget does in the browser.
const solve = (challenge: ContentReportChallenge): ContentReportProof => {
  for (let number = 0; number <= challenge.maxnumber; number++) {
    if (sha256(`${challenge.salt}${number}`) === challenge.challenge) {
      return {
        algorithm: challenge.algorithm,
        challenge: challenge.challenge,
        number,
        salt: challenge.salt,
        signature: challenge.signature,
      };
    }
  }
  throw new Error('unsolvable challenge');
};

const setup = () => {
  let time = 1_000_000_000_000;
  const proofOfWork = createProofOfWork({
    maxNumber: MAX_NUMBER,
    now: () => time,
    secret: SECRET,
  });
  return {
    advance: (ms: number) => {
      time += ms;
    },
    proofOfWork,
  };
};

describe('content reports: proof of work', () => {
  it('issues a challenge in the ALTCHA format', () => {
    const { proofOfWork } = setup();
    const challenge = proofOfWork.createChallenge();

    assert.equal(challenge.algorithm, 'SHA-256');
    assert.equal(challenge.maxnumber, MAX_NUMBER);
    assert.match(challenge.salt, /^[\da-f]{24}\?expires=\d+&$/);
    assert.equal(
      challenge.signature,
      createHmac('sha256', SECRET).update(challenge.challenge).digest('hex'),
    );
  });

  it('accepts a solved challenge', () => {
    const { proofOfWork } = setup();
    const proof = solve(proofOfWork.createChallenge());

    assert.equal(proofOfWork.verify(proof), 'ok');
  });

  it('refuses a wrong number', () => {
    const { proofOfWork } = setup();
    const proof = solve(proofOfWork.createChallenge());

    assert.equal(
      proofOfWork.verify({ ...proof, number: proof.number + 1 }),
      'invalid',
    );
  });

  it('refuses a challenge past its expiry', () => {
    const { advance, proofOfWork } = setup();
    const proof = solve(proofOfWork.createChallenge());
    advance(11 * 60 * 1000);

    assert.equal(proofOfWork.verify(proof), 'expired');
  });

  it('accepts a challenge only once', () => {
    const { proofOfWork } = setup();
    const proof = solve(proofOfWork.createChallenge());

    assert.equal(proofOfWork.verify(proof), 'ok');
    assert.equal(proofOfWork.verify(proof), 'replayed');
  });

  it('refuses a bad signature', () => {
    const { proofOfWork } = setup();
    const proof = solve(proofOfWork.createChallenge());

    assert.equal(
      proofOfWork.verify({ ...proof, signature: '0'.repeat(64) }),
      'invalid',
    );
  });

  it('refuses a challenge signed with another secret', () => {
    const { proofOfWork } = setup();
    const other = createProofOfWork({ maxNumber: MAX_NUMBER, secret: 'other' });
    const proof = solve(other.createChallenge());

    assert.equal(proofOfWork.verify(proof), 'invalid');
  });

  it('refuses a digit moved from the number into the salt', () => {
    const { proofOfWork } = setup();
    let proof = solve(proofOfWork.createChallenge());
    while (proof.number < 10) {
      proof = solve(proofOfWork.createChallenge());
    }
    const digits = String(proof.number);

    // Same hash, same signature: only the salt's format gives it away.
    const moved = {
      ...proof,
      number: Number(digits.slice(1)),
      salt: `${proof.salt}${digits[0]}`,
    };
    assert.equal(
      sha256(`${moved.salt}${digits.slice(1)}`),
      proof.challenge,
      'the forged proof hashes the same',
    );
    assert.equal(proofOfWork.verify(moved), 'invalid');
  });
});
