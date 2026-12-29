/// <reference types="mocha" />

import assert from 'node:assert';
import { ALL_ON, PLANB } from '../features.fixture.ts';
import { findLinkUpgrade } from '../registry.ts';
import {
  bubbleDefinition,
  chapterGlossarySlugs,
  findGlossaryWord,
  type GlossaryEntry,
  glossaryFeature,
  glossarySlug,
} from './glossary.ts';

const word = (
  fileName: string,
  term: string,
  shortDefinition: string | null = null,
  definition = '',
): GlossaryEntry => ({ fileName, term, shortDefinition, definition });

describe('glossarySlug', () => {
  it('reads the word of a glossary link, absolute or relative, with or without a language', () => {
    for (const href of [
      'https://planb.academy/resources/glossary/hash-function',
      'https://planb.academy/en/resources/glossary/hash-function',
      '/resources/glossary/hash-function',
      '/fr/resources/glossary/hash-function/',
      '/pcm/resources/glossary/hash-function',
      '/zh-Hans/resources/glossary/hash-function',
      '/resources/glossary/Hash-Function?x=1#top',
    ]) {
      assert.strictEqual(glossarySlug(href), 'hash-function', href);
    }
  });

  it('leaves every other link', () => {
    for (const href of [
      '',
      'https://planb.academy/resources/glossary',
      'https://planb.academy/resources/glossary/',
      'https://planb.academy/resources/books/the-book',
      'https://example.org/resources/glossary/utxo',
      '/resources/glossary/utxo/more',
      '/resources/glossary/%E0%A4',
    ]) {
      assert.strictEqual(glossarySlug(href), null, href);
    }
  });
});

describe('findGlossaryWord', () => {
  const words = [
    word('51-attack', '51% attack'),
    word('private-key', 'Private key'),
    word('hash', 'Hash function'),
  ];

  it('finds a word by its folder name first', () => {
    assert.strictEqual(
      findGlossaryWord(words, '51-attack')?.term,
      '51% attack',
    );
    assert.strictEqual(findGlossaryWord(words, 'hash')?.term, 'Hash function');
  });

  it('falls back on the term written as a slug', () => {
    const older = [word('pk', 'Private key')];
    assert.strictEqual(findGlossaryWord(older, 'private-key')?.fileName, 'pk');
  });

  it('finds nothing for an unknown word', () => {
    assert.strictEqual(findGlossaryWord(words, 'lightning'), undefined);
    assert.strictEqual(findGlossaryWord([], 'hash'), undefined);
  });
});

describe('bubbleDefinition', () => {
  it('says the short definition, as plain text', () => {
    assert.strictEqual(
      bubbleDefinition(
        word('x', 'X', 'A **block** of [data](https://e.org) in `code`.'),
      ),
      'A block of data in code.',
    );
  });

  it('keeps the underscores of a name, inside code or not', () => {
    assert.strictEqual(
      bubbleDefinition(word('x', 'X', 'Combines OP_CHECKSIG and OP_VERIFY.')),
      'Combines OP_CHECKSIG and OP_VERIFY.',
    );
    assert.strictEqual(
      bubbleDefinition(word('x', 'X', 'Levels: coin_type and address_index.')),
      'Levels: coin_type and address_index.',
    );
    assert.strictEqual(
      bubbleDefinition(
        word('x', 'X', '`SIGHASH_ANYPREVOUT` or `a*b*c`, _new_ and __old__.'),
      ),
      'SIGHASH_ANYPREVOUT or a*b*c, new and old.',
    );
  });

  it('else the first sentence of the full definition', () => {
    assert.strictEqual(
      bubbleDefinition(
        word('x', 'X', null, 'First sentence, v1.0 included. Second one.'),
      ),
      'First sentence, v1.0 included.',
    );
    assert.strictEqual(
      bubbleDefinition(
        word('x', 'X', null, 'Rate (approx. 500 EH/s), e.g. high. Next.'),
      ),
      'Rate (approx. 500 EH/s), e.g. high.',
    );
    assert.strictEqual(
      bubbleDefinition(word('x', 'X', '  ', 'No full stop')),
      'No full stop',
    );
  });

  it('never carries an image', () => {
    assert.strictEqual(
      bubbleDefinition(word('x', 'X', '![chart](a.webp) A curve.')),
      'A curve.',
    );
  });
});

describe('glossary feature', () => {
  const link = 'https://planb.academy/resources/glossary/utxo';

  it('claims glossary links only when the academy turns it on', () => {
    assert.deepStrictEqual(
      findLinkUpgrade(link, [glossaryFeature(ALL_ON)])?.params,
      { slug: 'utxo' },
    );
    assert.strictEqual(glossaryFeature(PLANB).link, undefined);
    assert.strictEqual(findLinkUpgrade(link, [glossaryFeature(PLANB)]), null);
  });
});

describe('chapterGlossarySlugs', () => {
  it('lists the glossary words a chapter links to, once each, in order', () => {
    const md = [
      'A [hash](https://planb.academy/resources/glossary/hash-function) and',
      'a [key](/fr/resources/glossary/Private-Key), again',
      '[the hash](<https://planb.academy/en/resources/glossary/hash-function>),',
      'a [course](https://planb.academy/courses/btc101) and ![a](x.webp).',
    ].join('\n');
    assert.deepStrictEqual(chapterGlossarySlugs(md), [
      'hash-function',
      'private-key',
    ]);
    assert.deepStrictEqual(chapterGlossarySlugs('No link here.'), []);
  });
});
