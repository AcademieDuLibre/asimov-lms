import { sha256 } from '@noble/hashes/sha2';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils';

/**
 * Report an error (option `contentReports`): a reader flags a passage of a
 * chapter, says what is wrong, and sends it to the instance's own server.
 * This module holds the plain parts the components and tests share.
 */

/**
 * SHA-256 of a text (UTF-8), in hexadecimal. Synchronous, and served over
 * plain http too, where the browser's `crypto.subtle` does not exist: the
 * proof of work needs thousands of hashes.
 */
export const sha256Hex = (text: string): string =>
  bytesToHex(sha256(utf8ToBytes(text)));

/** What a reader may say is wrong; the server takes the same list. */
export const REPORT_KINDS = [
  'typo',
  'wrong',
  'unclear',
  'translation',
  'link',
  'bug',
  'other',
] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

/** The passage a report points at: its words and a few around them. */
export interface Passage {
  text: string;
  before: string;
  after: string;
}

/** Limits the server sets on a passage (characters). */
export const PASSAGE_MAX = 1000;
const CONTEXT_MAX = 200;
/** How much context is kept on each side of the passage (characters). */
const CONTEXT = 80;

const squash = (text: string): string => text.replaceAll(/\s+/g, ' ').trim();

/**
 * The passage a selection names, with the words around it in the chapter
 * text, so the passage can be found again when the text moves. The
 * context is cut on a word boundary. Null for a selection of nothing.
 */
export const passageOf = (selected: string, whole: string): Passage | null => {
  const text = squash(selected).slice(0, PASSAGE_MAX);
  if (text.length < 2) return null;
  const flat = squash(whole);
  const at = flat.indexOf(text);
  if (at < 0) return { text, before: '', after: '' };
  const start = Math.max(0, at - CONTEXT);
  const before = flat.slice(start, at);
  const after = flat.slice(at + text.length, at + text.length + CONTEXT);
  return {
    text,
    before: (start > 0 ? before.replace(/^\S*\s/, '') : before)
      .trimStart()
      .slice(-CONTEXT_MAX),
    after: after
      .replace(/\s\S*$/, '')
      .trimEnd()
      .slice(0, CONTEXT_MAX),
  };
};

/** The proof-of-work challenge the server hands out (ALTCHA's format). */
export interface Challenge {
  algorithm: 'SHA-256';
  challenge: string;
  salt: string;
  signature: string;
  maxnumber: number;
}

/** The solved challenge, sent with an anonymous report. */
export interface Proof {
  algorithm: 'SHA-256';
  challenge: string;
  number: number;
  salt: string;
  signature: string;
}

/** Hashes between two pauses that let the page answer the reader. */
const BATCH = 2000;
const pause = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * Finds the number the server hid in its challenge: the one whose hash
 * with the salt is the challenge. Some thousands of hashes, in batches
 * that leave the page free; null if none up to `maxnumber` (a forged
 * challenge) or when `stop` says so.
 */
export const solveChallenge = async (
  { algorithm, challenge, salt, signature, maxnumber }: Challenge,
  stop: () => boolean = () => false,
): Promise<Proof | null> => {
  for (let number = 0; number <= maxnumber; number++) {
    if (number % BATCH === 0) {
      await pause();
      if (stop()) return null;
    }
    if (sha256Hex(salt + number) === challenge) {
      return { algorithm, challenge, number, salt, signature };
    }
  }
  return null;
};
