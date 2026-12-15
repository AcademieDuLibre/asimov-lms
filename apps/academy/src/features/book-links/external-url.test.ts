/// <reference types="mocha" />

import assert from 'node:assert';

import { externalUrl } from './external-url.ts';

describe('book link address', () => {
  it('keeps an absolute http(s) address, trimmed', () => {
    assert.strictEqual(
      externalUrl(' https://shop.example/book '),
      'https://shop.example/book',
    );
    assert.strictEqual(
      externalUrl('http://shop.example/book'),
      'http://shop.example/book',
    );
  });

  it('drops an empty, relative or non-web address', () => {
    for (const value of [
      null,
      undefined,
      '',
      '   ',
      'book.pdf',
      '/fr/resources/books/x',
      'javascript:alert(1)',
      'data:text/html,x',
      'mailto:a@example.org',
    ]) {
      assert.strictEqual(externalUrl(value), null, String(value));
    }
  });
});
