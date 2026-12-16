/// <reference types="mocha" />

import assert from 'node:assert';

import type { SitemapRow } from './queries/sitemap-pages.js';
import {
  languageTag,
  pagePath,
  sitemapIndexXml,
  sitemapLanguages,
  sitemapUrls,
  sitemapXml,
} from './sitemap.js';

const row = (fields: Partial<SitemapRow>): SitemapRow => ({
  id: '1',
  kind: 'books',
  language: null,
  name: 'x',
  parent: null,
  subparent: null,
  updated: null,
  ...fields,
});

describe('sitemap', () => {
  it('writes a language as the site does', () => {
    assert.equal(languageTag('zh-hans'), 'zh-Hans');
    assert.equal(languageTag('nb-no'), 'nb-NO');
    assert.equal(languageTag('FR'), 'fr');
  });

  it("makes each address as the site's own links do", () => {
    assert.equal(
      pagePath(
        row({ id: 'btc101', kind: 'courses', name: 'Bitcoin : les bases' }),
      ),
      '/courses/bitcoin-les-bases-btc101',
    );
    assert.equal(
      pagePath(
        row({
          id: 'abc',
          kind: 'chapters',
          name: 'Le Réseau',
          parent: 'btc101',
        }),
      ),
      '/courses/btc101/le-reseau-abc',
    );
    assert.equal(
      pagePath(
        row({
          id: 't1',
          kind: 'tutorials',
          name: 'Sparrow Wallet',
          parent: 'Wallet',
          subparent: 'Desktop Apps',
        }),
      ),
      '/tutorials/wallet/desktop-apps/sparrow-wallet-t1',
    );
    assert.equal(
      pagePath(row({ id: '7', kind: 'professors', name: 'Ada Lovelace' })),
      '/professor/ada-lovelace-7',
    );
    assert.equal(
      pagePath(row({ id: 'utxo', kind: 'glossary' })),
      '/resources/glossary/utxo',
    );
    assert.equal(
      pagePath(row({ id: '9', kind: 'lectures', name: 'Halving' })),
      '/resources/lectures/halving-9',
    );
    assert.equal(
      pagePath(row({ id: '9', kind: 'lectures', name: '' })),
      '/resources/lectures/9',
    );
    assert.equal(
      pagePath(row({ id: '4', kind: 'conferences', name: 'Bitcoin Week' })),
      '/resources/conferences/bitcoin-week-4',
    );
    assert.equal(
      pagePath(row({ id: '3', kind: 'podcasts', name: 'What Bitcoin Did' })),
      '/resources/podcasts/what-bitcoin-did-3',
    );
    assert.equal(pagePath(row({ kind: 'chapters' })), null);
  });

  it('lists the languages of the courses that the site serves', () => {
    assert.deepEqual(
      sitemapLanguages([
        row({ kind: 'courses', language: 'fr' }),
        row({ kind: 'courses', language: 'zh-hans' }),
        row({ kind: 'courses', language: 'nb-no' }),
        row({ kind: 'courses', language: 'fr' }),
        row({ kind: 'courses', language: 'ar' }),
        row({ kind: 'books', language: 'de' }),
      ]),
      ['fr', 'nb-NO', 'zh-Hans'],
    );
  });

  it('URL-encodes the addresses', () => {
    const [url] = sitemapUrls(
      [
        row({
          id: 'abc',
          kind: 'chapters',
          language: 'ja',
          name: '比特币',
          parent: 'btc101',
        }),
      ],
      { domain: 'https://example.org', exclude: [], language: 'ja' },
    ).filter((entry) => entry.loc.includes('/courses/btc101/'));
    assert.equal(
      url.loc,
      `https://example.org/ja/courses/btc101/${encodeURIComponent('比特币')}-abc`,
    );
  });

  it('leaves the chapters out with the courses', () => {
    const urls = sitemapUrls(
      [
        row({ id: 'btc101', kind: 'courses', language: 'fr', name: 'BTC' }),
        row({
          id: 'abc',
          kind: 'chapters',
          language: 'fr',
          name: 'Un',
          parent: 'btc101',
        }),
      ],
      { domain: 'https://example.org', exclude: ['courses'], language: 'fr' },
    );
    assert.ok(!urls.some((url) => url.loc.includes('/courses')));
  });

  it("keeps one language's pages, the pages of every language, and leaves a section out", () => {
    const urls = sitemapUrls(
      [
        row({ id: 'btc101', kind: 'courses', language: 'fr', name: 'BTC' }),
        row({ id: 'btc101', kind: 'courses', language: 'en', name: 'BTC' }),
        row({
          id: '3',
          kind: 'podcasts',
          name: 'Pod',
          updated: '2026-01-02T10:00:00Z',
        }),
        row({ id: '4', kind: 'conferences', name: 'Conf' }),
      ],
      {
        domain: 'https://example.org/',
        exclude: ['conferences'],
        language: 'fr',
      },
    ).map((url) => url.loc + (url.lastmod ? ` ${url.lastmod}` : ''));
    assert.ok(urls.includes('https://example.org/fr'));
    assert.ok(urls.includes('https://example.org/fr/courses/btc-btc101'));
    assert.ok(
      urls.includes(
        'https://example.org/fr/resources/podcasts/pod-3 2026-01-02',
      ),
    );
    assert.ok(!urls.some((url) => url.includes('/en/')));
    assert.ok(!urls.some((url) => url.includes('conferences')));
    assert.equal(new Set(urls).size, urls.length);
  });

  it('writes valid XML, its characters escaped', () => {
    const file = sitemapXml([{ loc: 'https://example.org/fr?a=1&b=2' }]);
    assert.match(file, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
    assert.ok(file.includes('<loc>https://example.org/fr?a=1&amp;b=2</loc>'));
    assert.ok(
      sitemapIndexXml('https://example.org', ['fr']).includes(
        '<loc>https://example.org/sitemaps/fr.xml</loc>',
      ),
    );
  });
});
