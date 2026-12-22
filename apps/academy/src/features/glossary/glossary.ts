import type { CourseChapterResponse } from '@blms/types';
import { TbVocabulary } from 'react-icons/tb';
import { academy } from '../../brands/academy.ts';
import type { Features } from '../../brands/schema.ts';
import type { ChapterToolData, Feature } from '../types.ts';

/**
 * Glossary bubbles (feature `glossary`, option `glossaryBubbles`): a word
 * of a chapter linked to the glossary shows its short definition in a
 * bubble, and the bubble links to the word's page. Off, the link is left
 * to upstream's `LinkRenderer`, unchanged.
 */

/** The fields of a glossary word the bubble reads. */
export interface GlossaryEntry {
  fileName: string;
  term: string;
  definition: string;
  shortDefinition: string | null;
}

const GLOSSARY_PATH =
  /^\/(?:[a-z]{2,3}(?:-[a-z0-9]+)?\/)?resources\/glossary\/([^/?#]+)\/?(?:[?#].*)?$/i;

/**
 * The word of a glossary link (its folder name in the content repository,
 * which is also its page id), or null for any other link. Relative or on
 * the Plan ₿ Academy origin the content uses, with or without a language.
 */
export const glossarySlug = (href: string): string | null => {
  const path = href.replace(/^https?:\/\/(?:www\.)?planb\.academy/i, '');
  const slug = GLOSSARY_PATH.exec(path)?.[1];
  if (!slug) return null;
  try {
    return decodeURIComponent(slug).toLowerCase();
  } catch {
    return null;
  }
};

/**
 * The word a link names: by its folder name, else (an older link) by its
 * term written as the slug writes it (`private-key` → `private key`).
 */
export const findGlossaryWord = <W extends GlossaryEntry>(
  words: Iterable<W>,
  slug: string,
): W | undefined => {
  const term = slug.replaceAll('-', ' ');
  let byTerm: W | undefined;
  for (const word of words) {
    if (word.fileName.toLowerCase() === slug) return word;
    if (!byTerm && word.term.toLowerCase() === term) byTerm = word;
  }
  return byTerm;
};

/**
 * Emphasis marks, removed. `_` marks only at a word's edge, as CommonMark
 * reads it: `OP_CHECKSIG` or `coin_type` keep their underscores.
 */
const unemphasize = (text: string): string =>
  text
    .replaceAll(/\*\*(.+?)\*\*/g, '$1')
    .replaceAll(
      /(?<![\p{L}\p{N}_])__(?!\s)(.+?)(?<!\s)__(?![\p{L}\p{N}_])/gu,
      '$1',
    )
    .replaceAll(/\*(.+?)\*/g, '$1')
    .replaceAll(
      /(?<![\p{L}\p{N}_])_(?!\s)(.+?)(?<!\s)_(?![\p{L}\p{N}_])/gu,
      '$1',
    );

/** Markdown marks a definition may carry, removed for the bubble. */
const plain = (text: string): string =>
  text
    .replaceAll(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replaceAll(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    // inline code is kept as written, its backticks removed
    .split(/(`[^`]+`)/)
    .map((part, i) => (i % 2 ? part.slice(1, -1) : unemphasize(part)))
    .join('')
    .replaceAll(/^#{1,6}\s+/gm, '')
    .replaceAll(/\s+/g, ' ')
    .trim();

/**
 * What the bubble says: the word's short definition (one sentence, written
 * for this), else the first sentence of its full definition; plain text.
 */
export const bubbleDefinition = (word: GlossaryEntry): string => {
  const short = word.shortDefinition ? plain(word.shortDefinition) : '';
  if (short) return short;
  const full = plain(word.definition);
  // a sentence ends before a capital: `e.g. a` or `approx. 500` go on
  const end = /[.!?](?=\s+\p{Lu}|$)/u.exec(full);
  return end ? full.slice(0, end.index + 1) : full;
};

/** The target of every markdown link, `[text](target)`. */
const LINK_TARGET = /\]\(\s*<?([^)\s>]+)/g;

/** The glossary words a chapter links to, once each, in order. */
export const chapterGlossarySlugs = (markdown: string): string[] => [
  ...new Set(
    [...markdown.matchAll(LINK_TARGET)].flatMap((m) => {
      const slug = glossarySlug(m[1]);
      return slug ? [slug] : [];
    }),
  ),
];

/** The words of the glossary a chapter links to, once each, in order. */
export const chapterGlossaryWords = <W extends GlossaryEntry>(
  chapter: Pick<CourseChapterResponse, 'rawContent'>,
  words: Iterable<W> | undefined,
): W[] => {
  if (!words) return [];
  const all = [...words];
  return chapterGlossarySlugs(chapter.rawContent ?? '').flatMap((slug) => {
    const word = findGlossaryWord(all, slug);
    return word ? [word] : [];
  });
};

export const glossaryFeature = (
  features: Features = academy.features,
): Feature => ({
  id: 'glossary',
  ...(features.glossaryBubbles
    ? {
        link: {
          match: (href: string) => {
            const slug = glossarySlug(href);
            return slug ? { slug } : null;
          },
          load: () => import('./glossary-word.tsx'),
        },
        // The chapter's glossary words, in the side panel, when it has some
        ...(features.sidePanel
          ? {
              tool: {
                label: 'features.glossary.tool',
                icon: TbVocabulary,
                appliesTo: (
                  chapter: CourseChapterResponse,
                  data?: ChapterToolData,
                ) => chapterGlossaryWords(chapter, data?.glossary).length > 0,
                load: () => import('./chapter-glossary.tsx'),
              },
            }
          : {}),
      }
    : {}),
});
