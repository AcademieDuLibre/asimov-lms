import { sql } from '@blms/database';

/** One public page of the content, before it becomes an address. */
export interface SitemapRow {
  kind: SitemapKind;
  /** The content's language; null when the page exists in every language. */
  language: string | null;
  id: string;
  name: string;
  /** The course of a chapter; the category of a tutorial. */
  parent: string | null;
  /** The subcategory of a tutorial. */
  subparent: string | null;
  updated: Date | string | null;
}

export const SITEMAP_KINDS = [
  'courses',
  'chapters',
  'tutorials',
  'professors',
  'books',
  'podcasts',
  'movies',
  'channels',
  'newsletters',
  'papers',
  'projects',
  'glossary',
  'lectures',
  'conferences',
] as const;
export type SitemapKind = (typeof SITEMAP_KINDS)[number];

/**
 * Every public page of the content, with what its address is made of. A
 * resource that has one language (a podcast, a film…) has a page in every
 * language of the site: its language is null.
 */
export const getSitemapPagesQuery = () => sql<SitemapRow[]>`
  SELECT 'courses' AS kind, cl.language, c.id::text AS id, cl.name,
    NULL AS parent, NULL AS subparent, NULL::timestamptz AS updated
  FROM content.courses c
  JOIN content.courses_localized cl ON cl.course_id = c.id
  WHERE c.is_archived = false

  UNION ALL
  SELECT 'chapters', ch.language, ch.chapter_id::text, ch.title,
    ch.course_id::text, NULL, NULL
  FROM content.course_chapters_localized ch
  JOIN content.courses c ON c.id = ch.course_id
  WHERE c.is_archived = false

  UNION ALL
  SELECT 'tutorials', tl.language, t.id::text, t.name,
    t.category, t.subcategory, t.last_update_content
  FROM content.tutorials t
  JOIN content.tutorials_localized tl ON tl.tutorial_id = t.id
  WHERE t.is_archived = false

  UNION ALL
  SELECT 'professors', pl.language, p.id::text, p.name,
    NULL, NULL, NULL::timestamptz
  FROM content.professors p
  JOIN content.professors_localized pl ON pl.professor_id = p.id

  UNION ALL
  SELECT 'books', bl.language, r.id::text, bl.title, NULL, NULL, r.last_updated
  FROM content.books b
  JOIN content.resources r ON r.id = b.resource_id
  JOIN content.books_localized bl ON bl.book_id = b.resource_id

  UNION ALL
  SELECT 'projects', pl.language, r.id::text, p.name, NULL, NULL, r.last_updated
  FROM content.projects p
  JOIN content.resources r ON r.id = p.resource_id
  JOIN content.projects_localized pl ON pl.id = p.id

  UNION ALL
  SELECT 'glossary', wl.language, w.file_name, wl.term, NULL, NULL, r.last_updated
  FROM content.glossary_words w
  JOIN content.resources r ON r.id = w.resource_id
  JOIN content.glossary_words_localized wl ON wl.glossary_word_id = w.resource_id

  UNION ALL
  SELECT 'podcasts', NULL, r.id::text, p.name, NULL, NULL, r.last_updated
  FROM content.podcasts p JOIN content.resources r ON r.id = p.resource_id

  UNION ALL
  SELECT 'movies', NULL, r.id::text, m.title, NULL, NULL, r.last_updated
  FROM content.movies m JOIN content.resources r ON r.id = m.resource_id

  UNION ALL
  SELECT 'channels', NULL, r.id::text, yc.name, NULL, NULL, r.last_updated
  FROM content.youtube_channels yc JOIN content.resources r ON r.id = yc.resource_id

  UNION ALL
  SELECT 'newsletters', NULL, r.id::text, n.title, NULL, NULL, r.last_updated
  FROM content.newsletters n JOIN content.resources r ON r.id = n.resource_id

  UNION ALL
  SELECT 'papers', NULL, r.id::text, rp.title, NULL, NULL, r.last_updated
  FROM content.research_papers rp JOIN content.resources r ON r.id = rp.resource_id

  UNION ALL
  SELECT 'conferences', NULL, r.id::text, c.name, NULL, NULL, r.last_updated
  FROM content.conferences c JOIN content.resources r ON r.id = c.resource_id

  UNION ALL
  SELECT 'lectures', NULL, e.id::text, COALESCE(e.name, ''), NULL, NULL,
    NULL::timestamptz
  FROM content.events e
  WHERE e.type = 'lecture' AND e.end_date < NOW() - INTERVAL '30 days'
`;
