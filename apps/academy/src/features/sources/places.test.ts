/// <reference types="mocha" />

import assert from 'node:assert';

import type { CourseResponse } from '@blms/types';
import {
  blockSpots,
  type ChapterRefs,
  chapterPlaces,
  excerpt,
  headingAbove,
  inlineLeaves,
  type MdNode,
  markdownBlocks,
  markNumbers,
  markSources,
  normalized,
  passageText,
  referencePlaces,
  SOURCE_MARK,
  sourceIndex,
} from './places.ts';
import { numberReferences, shortUrl } from './references.ts';
import { bibliography, type CourseSourcesData } from './sources.ts';

const chapter = (
  chapterId: string,
  chapterIndex: number,
  rawContent: string,
) => ({
  chapterId,
  chapterIndex,
  title: `Title ${chapterId}`,
  rawContent,
  sections: [] as string[],
  isCourseReview: false,
  isCourseExam: false,
  isSingleTrialExam: false,
  isCourseConclusion: false,
});

const course = (parts: unknown[]) =>
  ({
    id: '33333333-3333-4333-8333-333333333333',
    index: 'x101',
    name: 'X',
    language: 'en',
    parts,
  }) as unknown as CourseResponse;

const data = (
  entries: Partial<CourseSourcesData['entries'][number]>[],
): CourseSourcesData => ({
  courseIndex: 'x101',
  entries: entries.map((e) => ({
    chapter: 'Title',
    chapterId: null,
    passage: null,
    claim: 'A claim.',
    status: 'verified',
    before: null,
    sources: [],
    note: null,
    checked: null,
    ...e,
  })),
});

const work = (title: string, url: string | null) => ({
  title,
  author: 'Someone',
  date: '2008',
  url,
  reference: null,
  type: 'primary' as const,
});

const C1 = [
  'The coinbase is unique to each block and always the first in the block.',
  '',
  'Its reward has two parts: **[block subsidy](https://example.org/subsidy)** and fees, see [the paper](https://bitcoin.org/bitcoin.pdf).',
  '',
  '- A list item citing <https://bitnodes.io/nodes/>.',
  '',
  '```',
  'unique to each block and always the first in the block',
  '```',
].join('\n');

const sample = course([
  {
    partId: 'p1',
    partIndex: 1,
    title: 'One',
    chapters: [
      chapter('c1', 1, C1),
      chapter('c2', 2, 'Nothing cited, the block subsidy again.'),
    ],
  },
]);

const facts = data([
  {
    chapterId: 'c1',
    passage: 'unique to each block and always the first in the block',
    sources: [
      work(
        'Bitcoin: A Peer-to-Peer Electronic Cash System',
        'https://bitcoin.org/bitcoin.pdf',
      ),
    ],
  },
  {
    chapterId: 'c1',
    passage: '**[block subsidy](https://example.org/subsidy)**',
    sources: [work('GetBlockSubsidy', 'https://github.com/x/validation.cpp')],
  },
  {
    chapterId: 'c1',
    passage: 'a passage the chapter does not have',
    sources: [work('Elsewhere', 'https://elsewhere.example/')],
  },
]);

describe('sources in the text: matching', () => {
  it('compares text without case, accents, quote or dash styles, spaces folded', () => {
    const a = normalized('  L’arbre  de\u00A0Merkle — “déjà”  ');
    const b = normalized('l\'arbre de merkle - "deja"');
    assert.strictEqual(a.text, b.text);
    assert.strictEqual(a.at.length, a.text.length);
  });

  it('reads a markdown line as text, links kept, marks, images and tags out', () => {
    const leaves = inlineLeaves(
      'A **[block *subsidy*](https://x.org/a)** and `code` <https://b.org/c> then https://c.org/x. ![img](i.png)<br>\\* &amp; snake_case',
    );
    assert.strictEqual(
      leaves.map((l) => l.text).join(''),
      'A block subsidy and code https://b.org/c then https://c.org/x. * & snake_case',
    );
    assert.deepStrictEqual(
      [...new Set(leaves.flatMap((l) => (l.href ? [l.href] : [])))],
      ['https://x.org/a', 'https://b.org/c', 'https://c.org/x'],
    );
    assert.deepStrictEqual(
      passageText('**[block subsidy](https://x.org/a)**'),
      {
        text: 'block subsidy',
        hrefs: ['https://x.org/a'],
      },
    );
  });

  it('cuts a chapter into paragraphs, items, headings and cells, code left out', () => {
    const blocks = markdownBlocks(
      [
        '## A title',
        'One line',
        'and its next line.',
        '',
        '- item one',
        '- item two',
        '',
        '| a | b |',
        '|---|---|',
        '| c | d |',
        '',
        '> quoted',
        '',
        '```js',
        'code();',
        '```',
      ].join('\n'),
    ).map((b) => b.leaves.map((l) => l.text).join(''));
    assert.deepStrictEqual(blocks, [
      'A title',
      'One line\nand its next line.',
      'item one',
      'item two',
      'a',
      'b',
      'c',
      'd',
      'quoted',
    ]);
  });

  it('leaves out what the markdown tree draws without words', () => {
    const blocks = markdownBlocks(
      [
        'A paragraph.',
        '',
        '    indented code, a passage();',
        '',
        '<details>',
        '<summary>Hidden</summary>',
        'An HTML block, kept whole.',
        '</details>',
        '',
        '<!--',
        'A comment.',
        '-->',
        '',
        '---',
        '',
        '- an item',
        '',
        '    its next paragraph',
        '',
        'The end &#233;t&eacute; &#x2014; &amp;.',
      ].join('\n'),
    ).map((b) => b.leaves.map((l) => l.text).join(''));
    assert.deepStrictEqual(blocks, [
      'A paragraph.',
      'an item',
      'its next paragraph',
      `The end ${String.fromCodePoint(0xe9)}t&eacute; ${String.fromCodePoint(0x2014)} &.`,
    ]);
  });

  it('knows its headings, underlined ones too', () => {
    const blocks = markdownBlocks(
      ['An underlined title', '===', '', '## C#', '', 'Text.'].join('\n'),
    );
    assert.deepStrictEqual(
      blocks.map((b) => [b.leaves.map((l) => l.text).join(''), b.heading]),
      [
        ['An underlined title', true],
        ['C#', true],
        ['Text.', false],
      ],
    );
  });

  const refs = (
    passages: { passage: string; numbers: number[] }[],
    links: [string, number][] = [],
  ): ChapterRefs => ({ links: new Map(links), passages });

  it('finds a passage on whole words only, once, and never a short one', () => {
    const leaves = inlineLeaves(
      'An exchange is not the change in Bitcoin jargon.',
    );
    assert.deepStrictEqual(
      blockSpots(
        leaves,
        refs([{ passage: 'change in bitcoin', numbers: [2] }]),
      ).map((s) => [s.start, s.end]),
      [
        [
          { leaf: 0, offset: 23 },
          { leaf: 0, offset: 40 },
        ],
      ],
    );
    assert.deepStrictEqual(
      blockSpots(leaves, refs([{ passage: 'xchange is not', numbers: [2] }])),
      [],
    );
    assert.deepStrictEqual(
      blockSpots(leaves, refs([{ passage: 'change', numbers: [2] }])),
      [],
    );
    const twice = chapterPlaces(
      [leaves, leaves],
      refs([{ passage: 'the change in Bitcoin', numbers: [2] }]),
    );
    assert.deepStrictEqual(
      twice.map((b) => b.spots.length),
      [1, 0],
    );
  });

  it('wants the link a passage cites inside the match, and puts the number after it', () => {
    const passage = '**[block subsidy](https://x.org/a)**';
    const plainFirst = inlineLeaves(
      'The block subsidy halves; the [block subsidy](https://x.org/a) and fees.',
    );
    const [spot] = blockSpots(plainFirst, refs([{ passage, numbers: [4] }]));
    assert.strictEqual(
      spot.start.leaf,
      1,
      'the linked words, not the first ones',
    );
    assert.deepStrictEqual(spot.at, { leaf: 1, offset: 13 });
    const otherLink = inlineLeaves('The [block subsidy](https://x.org/b).');
    assert.deepStrictEqual(
      blockSpots(otherLink, refs([{ passage, numbers: [4] }])),
      [],
    );
  });

  it('marks outside links, and one mark holds the numbers of one place', () => {
    const leaves = inlineLeaves(
      'See [the paper](https://www.bitcoin.org/bitcoin.pdf/) and [ours](https://planb.academy/x).',
    );
    const [place] = chapterPlaces(
      [leaves, leaves],
      refs(
        [{ passage: 'see the paper', numbers: [3, 1] }],
        [['bitcoin.org/bitcoin.pdf', 1]],
      ),
    );
    assert.deepStrictEqual(
      place.marks.map((m) => [m.at, m.numbers, m.anchors]),
      [[{ leaf: 1, offset: 9 }, [1, 3], [1, 3]]],
    );
    const second = chapterPlaces(
      [leaves, leaves],
      refs([], [['bitcoin.org/bitcoin.pdf', 1]]),
    );
    assert.deepStrictEqual(
      second.map((b) => b.marks.map((m) => m.anchors)),
      [[[1]], [[]]],
      'the first mark of a number anchors it',
    );
  });
});

describe('sources in the text: one numbering with the Sources tab', () => {
  const index = sourceIndex(sample, facts);

  it('numbers as the tab does, and gives each chapter its links and passages', () => {
    const tab = numberReferences(bibliography(sample, facts), '');
    const tabNumbers = tab.groups.flatMap((g) =>
      g.citations.map((c) => [c.n, c.citation.title]),
    );
    assert.deepStrictEqual(
      [...index.references.values()].map((r) => [r.n, r.citation.title]),
      tabNumbers,
    );
    const c1 = index.chapters.get('c1');
    assert.ok(c1);
    assert.deepStrictEqual(
      c1.passages.map((p) => p.numbers),
      [[1], [2], [3]],
    );
    // the paper is a fact's work and a link of the text: one number
    assert.strictEqual(c1.links.get('bitcoin.org/bitcoin.pdf'), 1);
    assert.strictEqual(index.chapters.has('c2'), false);
  });

  it('finds the paragraph of each reference, the sourced words marked', () => {
    const places = referencePlaces(sample, index);
    assert.deepStrictEqual(
      [...places.keys()].sort((a, b) => a - b),
      [1, 2, 3, 4, 5],
    );
    // the passage the chapter does not have: its chapter, no paragraph
    assert.deepStrictEqual(places.get(3)?.segments, []);
    assert.strictEqual(places.get(3)?.chapterId, 'c1');
    // what the course claims from it, and the words the file quotes
    assert.strictEqual(places.get(3)?.facts[0]?.claim, 'A claim.');
    assert.ok(places.get(3)?.facts[0]?.passage);
    assert.strictEqual(places.get(1)?.facts[0]?.claim, 'A claim.');
    assert.deepStrictEqual(places.get(1)?.segments, [
      { text: 'The coinbase is ', mark: false },
      {
        text: 'unique to each block and always the first in the block',
        mark: true,
      },
      { text: '.', mark: false },
    ]);
    assert.deepStrictEqual(
      places.get(2)?.segments.filter((s) => s.mark),
      [{ text: 'block subsidy', mark: true }],
    );
    assert.strictEqual(places.get(5)?.chapter.number, '1.1');
    assert.strictEqual(places.get(5)?.chapterId, 'c1');
  });

  it('keeps a long paragraph short around the words', () => {
    const long = `${'word '.repeat(300)}the sourced words here ${'tail '.repeat(300)}`;
    const leaves = inlineLeaves(long);
    const [spot] = blockSpots(leaves, {
      links: new Map(),
      passages: [{ passage: 'the sourced words here', numbers: [1] }],
    });
    const parts = excerpt(leaves, spot);
    assert.ok(parts[0].text.startsWith('…') && parts[0].text.length < 500);
    assert.ok(parts[2].text.endsWith('…') && parts[2].text.length < 500);
  });
});

describe('sources in the text: the marks in the markdown tree', () => {
  const text = (value: string): MdNode => ({ type: 'text', value });
  const marks = (node: MdNode): string[] =>
    (node.children ?? []).flatMap((c) =>
      c.type === SOURCE_MARK
        ? [
            `^${(c.data as { hProperties: { dataSourceRefs: string } }).hProperties.dataSourceRefs}`,
          ]
        : c.children
          ? [`${c.type}(${marks(c).join('')})`]
          : [c.value ?? ''],
    );

  it('splits a text, steps out of emphasis and links, leaves code alone', () => {
    const tree: MdNode = {
      type: 'root',
      children: [
        {
          type: 'paragraph',
          children: [
            text('Always the first in the block. Reward: '),
            {
              type: 'strong',
              children: [
                {
                  type: 'link',
                  url: 'https://example.org/subsidy',
                  children: [text('block subsidy')],
                },
              ],
            },
            text(' and fees.'),
          ],
        },
        { type: 'code', value: 'always the first in the block' },
      ],
    };
    markSources(tree, {
      links: new Map([['example.org/subsidy', 7]]),
      passages: [
        { passage: 'always the first in the block', numbers: [2] },
        {
          passage: '**[block subsidy](https://example.org/subsidy)**',
          numbers: [5],
        },
      ],
    });
    assert.deepStrictEqual(marks(tree.children?.[0] as MdNode), [
      'Always the first in the block',
      '^2',
      '. Reward: ',
      'strong(link(block subsidy))',
      '^5,7',
      ' and fees.',
    ]);
    assert.deepStrictEqual(tree.children?.[1], {
      type: 'code',
      value: 'always the first in the block',
    });
  });

  it('marks the real chapter tree the same way as its raw text', () => {
    const tree: MdNode = {
      type: 'root',
      children: [
        {
          type: 'list',
          children: [
            {
              type: 'listItem',
              children: [
                {
                  type: 'paragraph',
                  children: [
                    text('A list item citing '),
                    {
                      type: 'link',
                      url: 'https://bitnodes.io/nodes/',
                      children: [text('https://bitnodes.io/nodes/')],
                    },
                    text('.'),
                  ],
                },
              ],
            },
          ],
        },
      ],
    };
    const c1 = sourceIndex(sample, facts).chapters.get('c1');
    assert.ok(c1);
    markSources(tree, c1);
    const item = tree.children?.[0].children?.[0].children?.[0] as MdNode;
    const mark = item.children?.[2] as MdNode;
    assert.strictEqual(mark.type, SOURCE_MARK);
    assert.deepStrictEqual(
      (mark.data as { hProperties: unknown }).hProperties,
      { dataSourceRefs: '5', dataSourceAnchors: '5' },
    );
    assert.deepStrictEqual(markNumbers('5,12'), [5, 12]);
    assert.deepStrictEqual(markNumbers(undefined), []);
  });
});

describe('the section a place stands under', () => {
  const markdown = [
    '# Launching Bitcoin',
    '',
    'A first paragraph.',
    '',
    "## Let's start with a bit of history.",
    '',
    'October 31, 2008 marks the birth of Bitcoin.',
    '',
    'A paragraph that follows.',
  ].join('\n');
  const blocks = markdownBlocks(markdown);
  const at = (text: string) =>
    blocks.findIndex(
      (b) => b.leaves.map((leaf) => leaf.text).join('') === text,
    );

  it('is the nearest heading above the paragraph', () => {
    assert.strictEqual(
      headingAbove(blocks, at('A paragraph that follows.')),
      "Let's start with a bit of history.",
    );
    assert.strictEqual(
      headingAbove(blocks, at('A first paragraph.')),
      'Launching Bitcoin',
    );
  });

  it('is null above the first heading', () => {
    assert.strictEqual(headingAbove(blocks, 0), null);
  });

  it('reads a heading with marks as plain text, a paragraph never as one', () => {
    const marked = markdownBlocks(
      [
        'The *halving*',
        '',
        '## The *halving* of `nSubsidy`',
        '',
        'The *halving*',
        '',
        'A paragraph.',
      ].join('\n'),
    );
    assert.strictEqual(headingAbove(marked, 3), 'The halving of nSubsidy');
    assert.strictEqual(headingAbove(marked, 1), null);
  });
});

describe('shortUrl', () => {
  it('keeps the host and the last step of a long link', () => {
    assert.strictEqual(
      shortUrl(
        'https://www.metzdowd.com/pipermail/cryptography/2008-October/014810.html',
      ),
      'metzdowd.com/…/014810.html',
    );
  });

  it('keeps the query of the last step', () => {
    assert.strictEqual(
      shortUrl('https://bitcointalk.org/forum/index.php?topic=137.0'),
      'bitcointalk.org/…/index.php?topic=137.0',
    );
  });

  it('shows a short link whole, without its scheme', () => {
    assert.strictEqual(
      shortUrl('https://bitcointalk.org/index.php?topic=137.0'),
      'bitcointalk.org/index.php?topic=137.0',
    );
    assert.strictEqual(shortUrl('https://bitcoin.org/'), 'bitcoin.org');
  });
});
