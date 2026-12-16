/// <reference types="mocha" />

import assert from 'node:assert';

import { videosForLanguage } from './videos.ts';

const video = (language: string) => ({ language });

describe('videosForLanguage', () => {
  it('keeps every video when one is in the page language', () => {
    const videos = [video('fr'), video('es')];
    assert.deepStrictEqual(videosForLanguage(videos, 'es'), videos);
  });

  it('falls back to English when the page language has none', () => {
    assert.deepStrictEqual(
      videosForLanguage([video('fr'), video('en')], 'de'),
      [video('en')],
    );
  });

  it('keeps the original when there is no English video either', () => {
    const videos = [video('fr')];
    assert.deepStrictEqual(videosForLanguage(videos, 'en'), videos);
    assert.deepStrictEqual(videosForLanguage(videos, 'de'), videos);
  });

  it('shows nothing when there is no video', () => {
    assert.deepStrictEqual(videosForLanguage([], 'en'), []);
  });
});
