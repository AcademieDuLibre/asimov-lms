import { formatNameForURL, LANGUAGES_MAP } from '@blms/shared';

import type { SitemapKind, SitemapRow } from './queries/sitemap-pages.js';

/** The most addresses a sitemap file may hold (sitemaps.org). */
export const SITEMAP_MAX_URLS = 50_000;

export interface SitemapUrl {
  loc: string;
  lastmod?: string;
}

/**
 * A language as the site writes it in its addresses (BCP 47 case): the
 * database keeps `zh-hans` and `nb-no`, the site shows `zh-Hans` and `nb-NO`.
 */
export const languageTag = (language: string): string =>
  language
    .split('-')
    .map((part, index) => {
      if (index === 0) return part.toLowerCase();
      if (part.length === 4)
        return part[0].toUpperCase() + part.slice(1).toLowerCase();
      if (part.length === 2) return part.toUpperCase();
      return part.toLowerCase();
    })
    .join('-');

const slug = (name: string, id: string) => `${formatNameForURL(name)}-${id}`;

/**
 * The address of a page, after the language, as the page itself writes it
 * (it redirects any other form to this one). Not yet URL-encoded.
 */
export const pagePath = (row: SitemapRow): string | null => {
  switch (row.kind) {
    case 'courses': {
      return `/courses/${slug(row.name, row.id)}`;
    }
    case 'chapters': {
      return row.parent
        ? `/courses/${row.parent}/${slug(row.name, row.id)}`
        : null;
    }
    case 'tutorials': {
      return row.parent && row.subparent
        ? `/tutorials/${formatNameForURL(row.parent)}/${formatNameForURL(row.subparent)}/${slug(row.name, row.id)}`
        : null;
    }
    case 'professors': {
      return `/professor/${slug(row.name, row.id)}`;
    }
    case 'glossary': {
      return `/resources/glossary/${row.id}`;
    }
    case 'lectures': {
      // A lecture may have no name: its page then takes the bare id
      return `/resources/lectures/${row.name ? slug(row.name, row.id) : row.id}`;
    }
    default: {
      return `/resources/${row.kind}/${slug(row.name, row.id)}`;
    }
  }
};

/** The pages that list content, in every language: home, courses, tutorials, resources. */
const LIST_PAGES: Array<[string, SitemapKind | null]> = [
  ['', null],
  ['/courses', 'courses'],
  ['/tutorials', 'tutorials'],
  ['/professors', 'professors'],
  ['/resources', null],
  ['/resources/books', 'books'],
  ['/resources/podcasts', 'podcasts'],
  ['/resources/movies', 'movies'],
  ['/resources/channels', 'channels'],
  ['/resources/newsletters', 'newsletters'],
  ['/resources/papers', 'papers'],
  ['/resources/projects', 'projects'],
  ['/resources/glossary', 'glossary'],
  ['/resources/lectures', 'lectures'],
  ['/resources/conferences', 'conferences'],
];

const day = (value: Date | string | null): string | undefined => {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? undefined
    : date.toISOString().slice(0, 10);
};

/**
 * Whether the site serves a language: `LANGUAGES_MAP` holds the languages
 * the academy's addresses accept, written without dash (`zhhans`).
 */
const isSiteLanguage = (language: string) =>
  language.toLowerCase().replaceAll('-', '') in LANGUAGES_MAP;

/**
 * The site's languages: those its courses are written in and the site
 * serves, as the site writes them, sorted.
 */
export const sitemapLanguages = (rows: SitemapRow[]): string[] =>
  [
    ...new Set(
      rows
        .filter((row) => row.kind === 'courses' && row.language)
        .map((row) => languageTag(row.language as string))
        .filter(isSiteLanguage),
    ),
  ].sort();

/** A path with each of its segments URL-encoded, as `<loc>` requires. */
const encodePath = (path: string) =>
  path
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');

/**
 * The addresses of one language: the list pages, the pages written in that
 * language, and the pages that exist in every language. A section the
 * academy does not show (`exclude`) is left out, its list page too; leaving
 * out the courses leaves out their chapters. All of them: the caller keeps
 * at most `SITEMAP_MAX_URLS` in a file.
 */
export const sitemapUrls = (
  rows: SitemapRow[],
  {
    domain,
    language,
    exclude = [],
  }: { domain: string; language: string; exclude?: string[] },
): SitemapUrl[] => {
  const base = `${domain.replace(/\/+$/, '')}/${language}`;
  const off = new Set(exclude);
  if (off.has('courses')) off.add('chapters');
  const urls: SitemapUrl[] = LIST_PAGES.filter(
    ([, kind]) => !kind || !off.has(kind),
  ).map(([path]) => ({ loc: base + path }));
  const seen = new Set(urls.map((url) => url.loc));
  for (const row of rows) {
    if (off.has(row.kind)) continue;
    if (row.language && languageTag(row.language) !== language) continue;
    const path = pagePath(row);
    if (!path) continue;
    const loc = base + encodePath(path);
    if (seen.has(loc)) continue;
    seen.add(loc);
    urls.push({ loc, lastmod: day(row.updated) });
  }
  return urls;
};

const xml = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');

const HEAD = '<?xml version="1.0" encoding="UTF-8"?>\n';
const NS = 'http://www.sitemaps.org/schemas/sitemap/0.9';

/** A sitemap file: one `<url>` per address. */
export const sitemapXml = (urls: SitemapUrl[]): string =>
  `${HEAD}<urlset xmlns="${NS}">\n${urls
    .map(
      (url) =>
        `<url><loc>${xml(url.loc)}</loc>${url.lastmod ? `<lastmod>${url.lastmod}</lastmod>` : ''}</url>`,
    )
    .join('\n')}\n</urlset>\n`;

/** The sitemap index: one sitemap per language. */
export const sitemapIndexXml = (domain: string, languages: string[]): string =>
  `${HEAD}<sitemapindex xmlns="${NS}">\n${languages
    .map(
      (language) =>
        `<sitemap><loc>${xml(`${domain.replace(/\/+$/, '')}/sitemaps/${language}.xml`)}</loc></sitemap>`,
    )
    .join('\n')}\n</sitemapindex>\n`;
