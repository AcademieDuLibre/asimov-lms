import type { CourseResponse } from '@blms/types';
import { courseChapters } from './links.ts';
import { numberReferences } from './references.ts';
import {
  bibliography,
  type ChapterHeading,
  type Citation,
  type CourseSourcesData,
  citationKey,
  headingKey,
  sourceCitation,
  urlKey,
} from './sources.ts';

/**
 * Where each reference of the Sources tab stands in the course text. One
 * numbering for the whole course (the tab's `[n]`, from `bibliography()` and
 * `numberReferences()`), and the spots of each chapter that carry a number:
 * after an outside link the chapter cites, and after the `passage` of a
 * verified fact (`sources.yml`), when that passage is found in the chapter.
 *
 * Matching is on plain text: markdown marks, links and code ticks out,
 * spaces folded, case, accents, quotes and dashes ignored, whole words only.
 * A passage is placed once, at its first occurrence; a passage that cites a
 * link must find that link inside the match. Not found: no number, never a
 * guessed one.
 *
 * The chapter page works on the markdown tree react-markdown builds
 * (`markSources`, a remark step); the Sources tab, which only needs the
 * paragraph, on the raw markdown (`markdownBlocks`). Both share the matching
 * below. Pure functions, no browser.
 */

// ------------------------------------------------ the shared numbering

/** One reference of the course: its number, its citation, its chapter. */
export interface CourseReference {
  n: number;
  citation: Citation;
  chapter: ChapterHeading;
  /** The chapter it belongs to; null for facts tied to no chapter. */
  chapterId: string | null;
  /** What the course says on the strength of this reference. */
  facts: SourcedFact[];
}

/**
 * A fact of `sources.yml` a reference backs: what the course claims and,
 * when the file quotes it, the words of the course that say so (in the
 * language the file was written in).
 */
export interface SourcedFact {
  claim: string;
  passage: string | null;
}

/** A verified fact's passage and the numbers of the works it rests on. */
export interface PassageRef {
  passage: string;
  numbers: readonly number[];
}

/** What a chapter's text can carry: its links' numbers, its passages. */
export interface ChapterRefs {
  /** `urlKey` of a link → its number. */
  links: ReadonlyMap<string, number>;
  passages: readonly PassageRef[];
}

export interface SourceIndex {
  references: ReadonlyMap<number, CourseReference>;
  /** By chapter id, only chapters with references. */
  chapters: ReadonlyMap<string, ChapterRefs>;
}

/**
 * The course's references numbered exactly as the Sources tab numbers them,
 * and what each chapter's text can be marked with.
 */
export const sourceIndex = (
  course: Pick<CourseResponse, 'parts'>,
  data: CourseSourcesData | null | undefined,
): SourceIndex => {
  const idOf = new Map<string, string>();
  for (const c of courseChapters(course)) {
    const key = headingKey(c);
    if (!idOf.has(key)) idOf.set(key, c.chapterId);
  }
  const references = new Map<number, CourseReference>();
  const chapters = new Map<string, ChapterRefs>();
  const numbered = numberReferences(bibliography(course, data), '');
  for (const group of numbered.groups) {
    const chapterId = idOf.get(headingKey(group.chapter)) ?? null;
    const keys = new Map<string, number>();
    const links = new Map<string, number>();
    for (const { n, citation } of group.citations) {
      references.set(n, {
        n,
        citation,
        chapter: group.chapter,
        chapterId,
        facts: [],
      });
      keys.set(citationKey(citation), n);
      if (citation.url) links.set(urlKey(citation.url), n);
    }
    if (!chapterId) continue;
    const passages = (data?.entries ?? []).flatMap((entry) => {
      const passage = entry.passage?.trim();
      if (entry.chapterId !== chapterId) return [];
      const numbers = [
        ...new Set(
          entry.sources.flatMap((s) => {
            const n = keys.get(citationKey(sourceCitation(s)));
            return n === undefined ? [] : [n];
          }),
        ),
      ].sort((a, b) => a - b);
      const claim = entry.claim.trim();
      if (claim) {
        for (const n of numbers) {
          references.get(n)?.facts.push({ claim, passage: passage || null });
        }
      }
      return passage && numbers.length > 0 ? [{ passage, numbers }] : [];
    });
    chapters.set(chapterId, { links, passages });
  }
  return { references, chapters };
};

// ------------------------------------------------ blocks of text

/**
 * A run of text in a block (paragraph, heading, table cell), inside a link
 * or not. `link` tells the links of a block apart.
 */
export interface Leaf {
  text: string;
  link: number | null;
  href: string | null;
}

/** A place in a block: a leaf and a character offset in it. */
export interface Pos {
  leaf: number;
  offset: number;
}

/** A sourced spot of a block. */
export interface Spot {
  kind: 'link' | 'passage';
  numbers: number[];
  /** The words that are sourced: the link text, or the passage. */
  start: Pos;
  end: Pos;
  /** Where its number goes: after them, outside any link. */
  at: Pos;
}

/** A number mark: one place, the numbers there, the ones anchored there. */
export interface Mark {
  at: Pos;
  numbers: number[];
  /** Numbers whose first mark in the chapter this is (`#src-<n>`). */
  anchors: number[];
}

export interface BlockPlaces {
  spots: Spot[];
  marks: Mark[];
}

/** Shorter passages are too likely to match the wrong words. */
const MIN_PASSAGE = 8;

const IGNORED = /[\u00ad\u200b-\u200d\u2060\ufeff]/;
const SINGLE_QUOTES = /[\u2018-\u201b\u2032`\u00b4]/;
const DOUBLE_QUOTES = /[\u201c-\u201f\u00ab\u00bb\u2033]/;
const DASHES = /[\u2010-\u2015\u2212]/;

/**
 * A text as the matching compares it, with, for each character, the index
 * of the character of `s` it comes from.
 */
export const normalized = (s: string): { text: string; at: number[] } => {
  let text = '';
  const at: number[] = [];
  let space = false;
  for (let i = 0; i < s.length; ) {
    const ch = String.fromCodePoint(s.codePointAt(i) ?? 0);
    const here = i;
    i += ch.length;
    if (IGNORED.test(ch)) continue;
    if (/\s/.test(ch)) {
      if (!space && text.length > 0) {
        text += ' ';
        at.push(here);
      }
      space = true;
      continue;
    }
    space = false;
    const out = SINGLE_QUOTES.test(ch)
      ? "'"
      : DOUBLE_QUOTES.test(ch)
        ? '"'
        : DASHES.test(ch)
          ? '-'
          : ch.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    for (const c of out) {
      text += c;
      at.push(here);
    }
  }
  if (text.endsWith(' ')) {
    text = text.slice(0, -1);
    at.pop();
  }
  return { text, at };
};

const WORD = /[\p{L}\p{N}]/u;
const isWord = (c: string | undefined) => c !== undefined && WORD.test(c);

/** `needle` in `hay` from `from`, not inside a longer word; -1 if absent. */
const findWords = (hay: string, needle: string, from: number): number => {
  for (let i = hay.indexOf(needle, from); i >= 0; ) {
    const end = i + needle.length;
    const startOk = !isWord(needle[0]) || !isWord(hay[i - 1]);
    const endOk = !isWord(needle[needle.length - 1]) || !isWord(hay[end]);
    if (startOk && endOk) return i;
    i = hay.indexOf(needle, i + 1);
  }
  return -1;
};

const comparePos = (a: Pos, b: Pos) => a.leaf - b.leaf || a.offset - b.offset;

/** The last leaf of the link leaf `i` is in, at its end. */
const outOfLink = (leaves: readonly Leaf[], pos: Pos): Pos => {
  const link = leaves[pos.leaf]?.link;
  if (link === null || link === undefined) return pos;
  let last = pos.leaf;
  for (let i = pos.leaf + 1; i < leaves.length; i += 1) {
    if (leaves[i].link === link) last = i;
  }
  return { leaf: last, offset: leaves[last].text.length };
};

/** A passage as plain text, with the links it cites. */
export const passageText = (
  passage: string,
): { text: string; hrefs: string[] } => {
  const leaves = inlineLeaves(passage.trim());
  return {
    text: leaves.map((l) => l.text).join(''),
    hrefs: [
      ...new Set(leaves.flatMap((l) => (l.href === null ? [] : [l.href]))),
    ],
  };
};

/**
 * The sourced spots of one block, in reading order. `placed` holds the
 * passages already found in an earlier block (index in `refs.passages`).
 */
export const blockSpots = (
  leaves: readonly Leaf[],
  refs: ChapterRefs,
  placed: Set<number> = new Set(),
): Spot[] => {
  const spots: Spot[] = [];
  const starts: number[] = [];
  let all = '';
  for (const leaf of leaves) {
    starts.push(all.length);
    all += leaf.text;
  }
  // a character index of `all` as a place: the leaf it starts, or ends
  const startPos = (i: number): Pos => {
    let leaf = leaves.length - 1;
    while (leaf > 0 && (starts[leaf] > i || leaves[leaf].text.length === 0))
      leaf -= 1;
    return { leaf, offset: i - starts[leaf] };
  };
  const endPos = (i: number): Pos => {
    let leaf = 0;
    while (
      leaf < leaves.length - 1 &&
      (starts[leaf] + leaves[leaf].text.length < i ||
        leaves[leaf].text.length === 0)
    )
      leaf += 1;
    return { leaf, offset: i - starts[leaf] };
  };

  // the links
  const seen = new Set<number>();
  leaves.forEach((leaf, i) => {
    if (leaf.link === null || leaf.href === null || seen.has(leaf.link)) return;
    seen.add(leaf.link);
    const n = refs.links.get(urlKey(leaf.href));
    if (n === undefined) return;
    const end = outOfLink(leaves, { leaf: i, offset: 0 });
    let first = i;
    while (first < end.leaf && leaves[first].text.length === 0) first += 1;
    if (end.offset === 0 && first === end.leaf) return; // a link without words
    spots.push({
      kind: 'link',
      numbers: [n],
      start: { leaf: first, offset: 0 },
      end,
      at: end,
    });
  });

  // the passages
  const hay = normalized(all);
  refs.passages.forEach((ref, index) => {
    if (placed.has(index)) return;
    const plain = passageText(ref.passage);
    const needle = normalized(plain.text).text;
    if (needle.length < MIN_PASSAGE) return;
    const wanted = new Set(plain.hrefs.map(urlKey));
    for (let i = findWords(hay.text, needle, 0); i >= 0; ) {
      const from = hay.at[i];
      const lastChar = hay.at[i + needle.length - 1];
      const to =
        lastChar + String.fromCodePoint(all.codePointAt(lastChar) ?? 0).length;
      const start = startPos(from);
      const end = endPos(to);
      const linked = new Set(
        leaves
          .slice(start.leaf, end.leaf + 1)
          .flatMap((l) => (l.href === null ? [] : [urlKey(l.href)])),
      );
      if ([...wanted].every((h) => linked.has(h))) {
        placed.add(index);
        spots.push({
          kind: 'passage',
          numbers: [...ref.numbers],
          start,
          end,
          at: outOfLink(leaves, end),
        });
        return;
      }
      i = findWords(hay.text, needle, i + 1);
    }
  });

  return spots.sort((a, b) => comparePos(a.start, b.start));
};

/**
 * The spots and marks of a chapter, block by block: spots ending at the same
 * place share one mark; the first mark of each number anchors it.
 */
export const chapterPlaces = (
  blocks: readonly (readonly Leaf[])[],
  refs: ChapterRefs,
): BlockPlaces[] => {
  const placed = new Set<number>();
  const anchored = new Set<number>();
  return blocks.map((leaves) => {
    const spots = blockSpots(leaves, refs, placed);
    const byPlace = new Map<string, Mark>();
    for (const spot of [...spots].sort((a, b) => comparePos(a.at, b.at))) {
      const key = `${spot.at.leaf}:${spot.at.offset}`;
      const mark = byPlace.get(key) ?? {
        at: spot.at,
        numbers: [],
        anchors: [],
      };
      for (const n of spot.numbers)
        if (!mark.numbers.includes(n)) mark.numbers.push(n);
      byPlace.set(key, mark);
    }
    const marks = [...byPlace.values()];
    for (const mark of marks) {
      mark.numbers.sort((a, b) => a - b);
      mark.anchors = mark.numbers.filter((n) => {
        if (anchored.has(n)) return false;
        anchored.add(n);
        return true;
      });
    }
    return { spots, marks };
  });
};

// ------------------------------------------------ raw markdown (Sources tab)

// One level of parentheses inside a URL (Wikipedia: `Foo_(bar)`).
const URL_PART = String.raw`(?:[^()\s<>]|\([^()\s<>]*\))+`;
const TITLE = String.raw`(?:\s+(?:"[^"]*"|'[^']*'))?`;
const BRACKETS = String.raw`(?:[^\[\]]|\[[^\[\]]*\])*`;
const BARE_CHARS = String.raw`[^\s<>()[\]"'\x60]`;
const TOKEN = new RegExp(
  [
    String.raw`(?<ticks>\x60+)(?<code>[^\x60]|[^\x60][\s\S]*?[^\x60])\k<ticks>(?!\x60)`,
    String.raw`(?<image>!\[${BRACKETS}\]\(\s*<?(?:${URL_PART})?>?${TITLE}\s*\))`,
    String.raw`\[(?<text>${BRACKETS})\]\(\s*<?(?<href>${URL_PART})>?${TITLE}\s*\)`,
    String.raw`<(?<auto>https?:\/\/[^>\s]+)>`,
    String.raw`(?<tag><\/?[a-zA-Z][^>]*>|<!--[\s\S]*?-->)`,
    String.raw`&(?<entity>amp|lt|gt|quot|apos|nbsp|#\d{1,7}|#[xX][\da-fA-F]{1,6});`,
    String.raw`\\(?<escaped>[!-\/:-@\[-\x60{-~])`,
    String.raw`(?<bare>https?:\/\/${BARE_CHARS}+(?:\(${BARE_CHARS}*\)${BARE_CHARS}*)*)`,
    String.raw`(?<marks>\*+|~~|(?<![\p{L}\p{N}])_+|_+(?![\p{L}\p{N}]))`,
  ].join('|'),
  'gu',
);
const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00A0',
};

/** An entity's character, a numeric one included (`&#233;`, `&#xE9;`). */
const entityText = (name: string, raw: string): string => {
  if (!name.startsWith('#')) return ENTITIES[name] ?? raw;
  const hex = name[1] === 'x' || name[1] === 'X';
  const code = Number.parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10);
  const invalid =
    code === 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff);
  return String.fromCodePoint(invalid ? 0xfffd : code);
};

/**
 * The text of a markdown line as leaves: emphasis marks, images and HTML
 * tags out, link texts kept with their link, code without its ticks.
 */
export const inlineLeaves = (
  markdown: string,
  ids: { next: number } = { next: 0 },
  link: { id: number; href: string } | null = null,
): Leaf[] => {
  const leaves: Leaf[] = [];
  const plain = (text: string) => {
    if (text)
      leaves.push({ text, link: link?.id ?? null, href: link?.href ?? null });
  };
  const linked = (text: string, href: string) => {
    if (link) return plain(text);
    leaves.push({ text, link: ids.next, href });
    ids.next += 1;
  };
  let last = 0;
  for (const m of markdown.matchAll(TOKEN)) {
    const at = m.index ?? 0;
    plain(markdown.slice(last, at));
    last = at + m[0].length;
    const g = m.groups ?? {};
    if (g.code !== undefined) plain(g.code);
    else if (g.href !== undefined) {
      if (link) plain(g.text ?? '');
      else {
        const id = ids.next;
        ids.next += 1;
        leaves.push(...inlineLeaves(g.text ?? '', ids, { id, href: g.href }));
      }
    } else if (g.auto !== undefined) linked(g.auto, g.auto);
    else if (g.entity !== undefined) plain(entityText(g.entity, m[0]));
    else if (g.escaped !== undefined) plain(g.escaped);
    else if (g.bare !== undefined) {
      const href = g.bare.replace(/[.,;:!?*_]+$/, '');
      linked(href, href);
      plain(g.bare.slice(href.length));
    }
    // images, tags and emphasis marks leave no text
  }
  plain(markdown.slice(last));
  return leaves;
};

/** A block of a chapter's raw markdown, and whether it is a heading. */
export interface MarkdownBlock {
  leaves: Leaf[];
  heading: boolean;
}

// The HTML blocks the markdown tree keeps whole (CommonMark kinds 1, 2, 6
// and 7), each with what ends it: they carry no words of the text.
const HTML_BLOCK_TAGS =
  'address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul';
const HTML_RAW = /^ {0,3}<(script|pre|style|textarea)(?:\s|>|$)/i;
const HTML_COMMENT = /^ {0,3}<!--/;
const HTML_BLOCK = new RegExp(
  `^ {0,3}</?(?:${HTML_BLOCK_TAGS})(?:\\s|/?>|$)`,
  'i',
);
// a tag alone on its line (it cannot break a paragraph)
const HTML_TAG_LINE =
  /^ {0,3}(?:<[a-zA-Z][a-zA-Z\d-]*(?:\s[^<>]*)?\/?>|<\/[a-zA-Z][a-zA-Z\d-]*\s*>)\s*$/;
const BLANK = /^\s*$/;

/** What ends the HTML block `line` opens, or null when it opens none. */
const htmlBlockEnd = (line: string, inParagraph: boolean): RegExp | null => {
  const raw = HTML_RAW.exec(line);
  if (raw) return new RegExp(`</${raw[1]}>`, 'i');
  if (HTML_COMMENT.test(line)) return /-->/;
  if (HTML_BLOCK.test(line)) return BLANK;
  if (!inParagraph && HTML_TAG_LINE.test(line)) return BLANK;
  return null;
};

/**
 * The blocks of a chapter's markdown, cut as the markdown tree cuts them:
 * paragraphs, list items, headings (`#` and underlined), table cells.
 * Code blocks (fenced or indented), HTML blocks and rules are left out.
 */
export const markdownBlocks = (markdown: string): MarkdownBlock[] => {
  const blocks: { text: string; heading: boolean }[] = [];
  let current: string[] = [];
  let fence: string | null = null;
  let html: RegExp | null = null;
  // inside a list, an indented line goes on its item: it is not code
  let listed = false;
  const flush = (heading = false) => {
    if (current.length > 0) blocks.push({ text: current.join('\n'), heading });
    current = [];
  };
  for (const line of markdown.split('\n')) {
    if (fence) {
      if (line.trim().startsWith(fence)) fence = null;
      continue;
    }
    if (html) {
      if (html.test(line)) html = null;
      continue;
    }
    if (!listed && current.length === 0 && /^(?: {4}|\t)/.test(line)) {
      continue; // indented code
    }
    const opening = line.match(/^\s*(`{3,}|~{3,})/);
    if (opening) {
      flush();
      fence = opening[1];
      continue;
    }
    if (!line.trim()) {
      flush();
      continue;
    }
    const htmlEnd = htmlBlockEnd(line, current.length > 0);
    if (htmlEnd) {
      flush();
      if (!htmlEnd.test(line)) html = htmlEnd;
      continue;
    }
    if (current.length > 0 && /^ {0,3}(?:=+|-+)\s*$/.test(line)) {
      flush(true); // the line above, underlined: a heading
      continue;
    }
    if (/^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/.test(line)) {
      flush(); // a rule
      continue;
    }
    if (/^\s*#{1,6}\s/.test(line)) {
      flush();
      current.push(line.replace(/^\s*#{1,6}\s+/, '').replace(/\s+#+\s*$/, ''));
      flush(true);
      continue;
    }
    if (/^\s*\|/.test(line)) {
      flush();
      if (/^\s*\|[\s:|-]*$/.test(line)) continue; // the delimiter row
      blocks.push(
        ...line
          .trim()
          .replace(/^\||\|$/g, '')
          .split(/(?<!\\)\|/)
          .map((cell) => ({ text: cell.trim(), heading: false })),
      );
      continue;
    }
    let body = line.replace(/^\s*(?:>\s?)+/, '');
    const item = body.match(/^\s*(?:[-*+]|\d{1,9}[.)])\s+/);
    if (item) {
      flush();
      body = body.slice(item[0].length);
      listed = true;
    } else if (!/^\s/.test(line)) {
      listed = false;
    }
    current.push(body.trim());
  }
  flush();
  return blocks.map(({ text, heading }) => ({
    leaves: inlineLeaves(text),
    heading,
  }));
};

/** A piece of a paragraph shown beside a reference; `mark`: the sourced words. */
export interface Segment {
  text: string;
  mark: boolean;
}

/** Context kept on each side of the sourced words, in characters. */
const EXCERPT_CONTEXT = 480;

/** The block around a spot, as plain text, the spot's words marked. */
export const excerpt = (leaves: readonly Leaf[], spot: Spot): Segment[] => {
  const starts: number[] = [];
  let all = '';
  for (const leaf of leaves) {
    starts.push(all.length);
    all += leaf.text;
  }
  const from = starts[spot.start.leaf] + spot.start.offset;
  const to = starts[spot.end.leaf] + spot.end.offset;
  const fold = (s: string) => s.replace(/\s+/g, ' ');
  let before = fold(all.slice(0, from)).trimStart();
  let after = fold(all.slice(to)).trimEnd();
  if (before.length > EXCERPT_CONTEXT) {
    const cut = before.slice(-EXCERPT_CONTEXT);
    before = `…${cut.slice(cut.indexOf(' ') + 1)}`;
  }
  if (after.length > EXCERPT_CONTEXT) {
    const cut = after.slice(0, EXCERPT_CONTEXT);
    after = `${cut.slice(0, cut.lastIndexOf(' '))}…`;
  }
  return [
    { text: before, mark: false },
    { text: fold(all.slice(from, to)), mark: true },
    { text: after, mark: false },
  ].filter((s) => s.text !== '');
};

/** Where a reference stands in the course: its chapter and paragraph. */
export interface ReferencePlace {
  chapterId: string;
  chapter: ChapterHeading;
  /** The section heading the paragraph stands under, when it has one. */
  heading: string | null;
  segments: Segment[];
  /** What the course says on the strength of the reference. */
  facts: SourcedFact[];
}

const blockText = (leaves: readonly Leaf[]) =>
  leaves
    .map((leaf) => leaf.text)
    .join('')
    .replace(/\s+/g, ' ')
    .trim();

/** The nearest heading above block `b`, as plain text, or null. */
export const headingAbove = (
  blocks: readonly MarkdownBlock[],
  b: number,
): string | null => {
  for (let i = b - 1; i >= 0; i -= 1) {
    if (blocks[i].heading) return blockText(blocks[i].leaves) || null;
  }
  return null;
};

/**
 * The first place of each reference in the course text, by number. A
 * reference that marks no spot (a passage in another language, a link the
 * text no longer has) stands at its chapter, without a paragraph
 * (`segments` empty); one tied to no chapter has no place.
 */
export const referencePlaces = (
  course: Pick<CourseResponse, 'parts'>,
  index: SourceIndex,
): Map<number, ReferencePlace> => {
  const places = new Map<number, ReferencePlace>();
  for (const chapter of courseChapters(course)) {
    const refs = index.chapters.get(chapter.chapterId);
    if (!refs) continue;
    const blocks = markdownBlocks(chapter.markdown);
    const leaves = blocks.map((block) => block.leaves);
    chapterPlaces(leaves, refs).forEach(({ spots }, b) => {
      for (const spot of spots) {
        for (const n of spot.numbers) {
          if (places.has(n)) continue;
          places.set(n, {
            chapterId: chapter.chapterId,
            chapter: { number: chapter.number, title: chapter.title },
            heading: headingAbove(blocks, b),
            segments: excerpt(leaves[b], spot),
            facts: index.references.get(n)?.facts ?? [],
          });
        }
      }
    });
  }
  for (const [n, reference] of index.references) {
    if (places.has(n) || reference.chapterId === null) continue;
    places.set(n, {
      chapterId: reference.chapterId,
      chapter: reference.chapter,
      heading: null,
      segments: [],
      facts: reference.facts,
    });
  }
  return places;
};

// ------------------------------------------------ the markdown tree (chapter)

/** The parts of an mdast node this step reads and writes. */
export interface MdNode {
  type: string;
  value?: string;
  url?: string;
  children?: MdNode[];
  data?: object;
}

/** The node type of a number mark (drawn as a `sup`). */
export const SOURCE_MARK = 'sourceMark';

const BLOCK_TYPES = new Set(['paragraph', 'heading', 'tableCell']);
const TEXT_TYPES = new Set(['text', 'inlineCode', 'inlineMath']);
const NO_TEXT = new Set([
  'image',
  'imageReference',
  'html',
  'footnoteReference',
  SOURCE_MARK,
]);

interface TreeBlock {
  leaves: Leaf[];
  /** For each leaf: its node and the nodes above it, from the block down. */
  nodes: { node: MdNode; path: MdNode[] }[];
}

const treeBlocks = (tree: MdNode): TreeBlock[] => {
  const blocks: TreeBlock[] = [];
  const inline = (
    node: MdNode,
    path: MdNode[],
    block: TreeBlock,
    ids: { next: number },
    link: { id: number; href: string } | null,
  ) => {
    for (const child of node.children ?? []) {
      if (TEXT_TYPES.has(child.type) || child.type === 'break') {
        block.leaves.push({
          text: child.type === 'break' ? ' ' : (child.value ?? ''),
          link: link?.id ?? null,
          href: link?.href ?? null,
        });
        block.nodes.push({ node: child, path });
      } else if (NO_TEXT.has(child.type)) {
        // no words
      } else if (child.type === 'link' && !link) {
        const id = ids.next;
        ids.next += 1;
        inline(child, [...path, child], block, ids, {
          id,
          href: child.url ?? '',
        });
      } else if (child.children) {
        inline(child, [...path, child], block, ids, link);
      }
    }
  };
  const walk = (node: MdNode) => {
    if (BLOCK_TYPES.has(node.type)) {
      const block: TreeBlock = { leaves: [], nodes: [] };
      inline(node, [node], block, { next: 0 }, null);
      blocks.push(block);
      return;
    }
    if (node.type === 'code' || node.type === 'html') return;
    for (const child of node.children ?? []) walk(child);
  };
  walk(tree);
  return blocks;
};

const markNode = (mark: Mark): MdNode => ({
  type: SOURCE_MARK,
  children: [],
  data: {
    hName: 'sup',
    hProperties: {
      dataSourceRefs: mark.numbers.join(','),
      dataSourceAnchors: mark.anchors.join(','),
    },
    hChildren: [{ type: 'text', value: mark.numbers.join(',') }],
  },
});

/** Puts `mark` at `pos`: inside a text, or after the run it ends. */
const insertMark = (block: TreeBlock, pos: Pos, mark: MdNode) => {
  const { node, path } = block.nodes[pos.leaf];
  const parent = path[path.length - 1];
  const siblings = parent.children ?? [];
  if (node.type === 'text' && pos.offset < (node.value ?? '').length) {
    const value = node.value ?? '';
    node.value = value.slice(0, pos.offset);
    siblings.splice(siblings.indexOf(node) + 1, 0, mark, {
      type: 'text',
      value: value.slice(pos.offset),
    });
    return;
  }
  // at the end of a run: after its emphasis, never inside a link
  let child = node;
  let depth = path.length - 1;
  while (depth > 0) {
    const above = path[depth];
    const kids = above.children ?? [];
    if (above.type !== 'link' && kids[kids.length - 1] !== child) break;
    child = above;
    depth -= 1;
  }
  const kids = path[depth].children ?? [];
  kids.splice(kids.indexOf(child) + 1, 0, mark);
};

/**
 * The chapter's markdown tree with its number marks (`SOURCE_MARK` nodes,
 * drawn as `<sup data-source-refs="3,4" data-source-anchors="3">`).
 */
export const markSources = (tree: MdNode, refs: ChapterRefs): void => {
  const blocks = treeBlocks(tree);
  const places = chapterPlaces(
    blocks.map((b) => b.leaves),
    refs,
  );
  places.forEach(({ marks }, b) => {
    // from the end, so earlier places stay where they are
    for (const mark of [...marks].sort((x, y) => comparePos(y.at, x.at))) {
      insertMark(blocks[b], mark.at, markNode(mark));
    }
  });
};

/** The remark step that marks a chapter (react-markdown `remarkPlugins`). */
export const remarkSourceMarks = (refs: ChapterRefs) => () => (tree: unknown) =>
  markSources(tree as MdNode, refs);

/** The numbers of a drawn mark, from its `data-source-*` value. */
export const markNumbers = (value: unknown): number[] =>
  String(value ?? '')
    .split(',')
    .map((s) => Number.parseInt(s, 10))
    .filter((n) => Number.isInteger(n) && n > 0);
