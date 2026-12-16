/// <reference types="mocha" />

import assert from 'node:assert';
import { createHash } from 'node:crypto';
import {
  type Challenge,
  PASSAGE_MAX,
  passageOf,
  sha256Hex,
  solveChallenge,
} from './report.ts';

const CHAPTER =
  'Bitcoin has a fixed supply. Every ten minutes or so, the miner adds a new block of transactions to the blockchain, a decentralized and distributed ledger. The reward halves every 210,000 blocks.';

describe('report: the passage', () => {
  it('keeps the words around it, cut on a word', () => {
    const passage = passageOf('adds a new block', CHAPTER);
    assert.ok(passage);
    assert.strictEqual(passage.text, 'adds a new block');
    assert.ok(passage.before.endsWith('the miner '), passage.before);
    assert.ok(passage.after.startsWith(' of transactions'), passage.after);
  });

  it('flattens the spaces and line breaks of a selection', () => {
    const passage = passageOf('  fixed\n   supply. ', CHAPTER);
    assert.strictEqual(passage?.text, 'fixed supply.');
  });

  it('is null for a selection of nothing', () => {
    assert.strictEqual(passageOf(' \n ', CHAPTER), null);
    assert.strictEqual(passageOf('a', CHAPTER), null);
  });

  it('keeps a passage it cannot find, without context', () => {
    assert.deepStrictEqual(passageOf('not in the text', CHAPTER), {
      text: 'not in the text',
      before: '',
      after: '',
    });
  });

  it('caps a long selection', () => {
    const long = 'word '.repeat(400);
    assert.strictEqual(passageOf(long, long)?.text.length, PASSAGE_MAX);
  });
});

describe('report: the proof of work', () => {
  const hash = (text: string) =>
    createHash('sha256').update(text).digest('hex');

  it('hashes as the server does', () => {
    for (const text of [
      '',
      'abc',
      'é ₿ 🙂',
      'x'.repeat(55),
      'y'.repeat(56),
      'z'.repeat(64),
      'w'.repeat(1000),
    ]) {
      assert.strictEqual(sha256Hex(text), hash(text), text.slice(0, 10));
    }
  });

  it('finds the hidden number', async () => {
    const salt = 'cafe?expires=1';
    const challenge: Challenge = {
      algorithm: 'SHA-256',
      challenge: hash(`${salt}1234`),
      salt,
      signature: 'sig',
      maxnumber: 5000,
    };
    assert.deepStrictEqual(await solveChallenge(challenge), {
      algorithm: 'SHA-256',
      challenge: challenge.challenge,
      number: 1234,
      salt,
      signature: 'sig',
    });
  });

  it('gives up on a challenge with no answer, or when stopped', async () => {
    const challenge: Challenge = {
      algorithm: 'SHA-256',
      challenge: 'none',
      salt: 's',
      signature: 'sig',
      maxnumber: 50,
    };
    assert.strictEqual(await solveChallenge(challenge), null);
    assert.strictEqual(
      await solveChallenge({ ...challenge, maxnumber: 5000 }, () => true),
      null,
    );
  });
});
