/// <reference types="mocha" />

import assert from 'node:assert';

import { createPostgresClient } from '@blms/database';

import { getVideosQuery } from './get-videos.js';

// Initialise the module-level `sql` helper. No connection is opened: the
// queries are only built, never executed.
createPostgresClient({
  database: 'test',
  host: '127.0.0.1',
  password: 'test',
  port: 1,
  username: 'test',
});

interface Fragment {
  strings: readonly string[];
  args: unknown[];
}

const isFragment = (value: unknown): value is Fragment =>
  typeof value === 'object' && value !== null && 'strings' in value;

/** The query's text, nested fragments inlined, each value as `?`. */
const textOf = (query: Fragment): string =>
  query.strings
    .map((part, i) => {
      if (i === query.strings.length - 1) return part;
      const arg = query.args[i];
      return part + (isFragment(arg) ? textOf(arg) : '?');
    })
    .join('')
    .replace(/\s+/g, ' ');

const queryText = (language?: string) =>
  textOf(getVideosQuery('v-1', language) as unknown as Fragment);

describe('getVideosQuery', () => {
  it('keeps the page language, else English, else the original', () => {
    const text = queryText('de');
    assert.match(
      text,
      /vl2\.language = LOWER\(\?\)\) AND \(vl\.language = LOWER\(\?\) OR vl\.language = c\.original_language\)/,
    );
    assert.match(
      text,
      /NOT EXISTS\(SELECT 1 FROM content\.videos_localized vl2 WHERE vl2\.id = v\.id AND vl2\.language = LOWER\(\?\)\) AND vl\.language = 'en'/,
    );
    assert.match(
      text,
      /NOT EXISTS\(SELECT 1 FROM content\.videos_localized vl2 WHERE vl2\.id = v\.id AND vl2\.language IN \(LOWER\(\?\), 'en'\)\) AND vl\.language = c\.original_language/,
    );
  });

  it('filters no language when none is asked', () => {
    assert.doesNotMatch(queryText(), /videos_localized vl2/);
  });
});
