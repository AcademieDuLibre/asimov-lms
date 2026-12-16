import { sql } from '@blms/database';

/** The resource categories that have a page of their own, so a card to open. */
export const LIBRARY_RESOURCE_CATEGORIES = [
  'books',
  'channels',
  'conferences',
  'movies',
  'newsletters',
  'papers',
  'podcasts',
  'projects',
];

type Kind = 'course' | 'tutorial' | 'resource';

/** What the user has kept, newest first: enough for the buttons' state. */
export const getLibraryIdsQuery = (uid: string) => sql<
  Array<{ kind: Kind; id: string }>
>`
  SELECT
    CASE
      WHEN course_id IS NOT NULL THEN 'course'
      WHEN tutorial_id IS NOT NULL THEN 'tutorial'
      ELSE 'resource'
    END AS kind,
    COALESCE(course_id, tutorial_id::text, resource_id::text) AS id
  FROM users.saved_items
  WHERE uid = ${uid}
  ORDER BY created_at DESC
`;

// Each save keeps the target when it exists (a resource: one with a page)
// and answers whether it was found; saving twice keeps one row.

export const saveCourseQuery = (uid: string, id: string) => sql<
  Array<{ found: number }>
>`
  WITH target AS (SELECT id FROM content.courses WHERE id = ${id}),
  kept AS (
    INSERT INTO users.saved_items (uid, course_id)
    SELECT ${uid}, id FROM target
    ON CONFLICT DO NOTHING
  )
  SELECT count(*)::int AS found FROM target
`;

export const saveTutorialQuery = (uid: string, id: string) => sql<
  Array<{ found: number }>
>`
  WITH target AS (SELECT id FROM content.tutorials WHERE id = ${id}),
  kept AS (
    INSERT INTO users.saved_items (uid, tutorial_id)
    SELECT ${uid}, id FROM target
    ON CONFLICT DO NOTHING
  )
  SELECT count(*)::int AS found FROM target
`;

export const saveResourceQuery = (uid: string, id: string) => sql<
  Array<{ found: number }>
>`
  WITH target AS (
    SELECT id FROM content.resources
    WHERE id = ${id} AND category = ANY(${LIBRARY_RESOURCE_CATEGORIES})
  ),
  kept AS (
    INSERT INTO users.saved_items (uid, resource_id)
    SELECT ${uid}, id FROM target
    ON CONFLICT DO NOTHING
  )
  SELECT count(*)::int AS found FROM target
`;

export const removeCourseQuery = (uid: string, id: string) => sql`
  DELETE FROM users.saved_items WHERE uid = ${uid} AND course_id = ${id}
`;

export const removeTutorialQuery = (uid: string, id: string) => sql`
  DELETE FROM users.saved_items WHERE uid = ${uid} AND tutorial_id = ${id}
`;

export const removeResourceQuery = (uid: string, id: string) => sql`
  DELETE FROM users.saved_items WHERE uid = ${uid} AND resource_id = ${id}
`;

export interface LibraryRow {
  kind: Kind;
  id: string;
  savedAt: Date;
  title: string | null;
  urlName: string | null;
  category: string | null;
  subcategory: string | null;
  path: string | null;
  image: string | null;
  lastCommit: string | null;
}

/**
 * The library's cards, newest first. A title is the one of the asked
 * language, else the original one; a resource's picture is the one its page
 * shows (a book's cover, a podcast's or project's logo, none for a paper, else the thumbnail).
 */
export const getLibraryQuery = (uid: string, language: string) => sql<
  LibraryRow[]
>`
  SELECT 'course' AS kind, c.id AS id, s.created_at AS saved_at,
    COALESCE(cl.name, co.name) AS title, COALESCE(cl.name, co.name) AS url_name,
    NULL AS category, NULL AS subcategory,
    'courses/' || c.index AS path, 'thumbnail.webp' AS image,
    c.last_commit
  FROM users.saved_items s
  JOIN content.courses c ON c.id = s.course_id
  LEFT JOIN content.courses_localized cl
    ON cl.course_id = c.id AND cl.language = ${language}
  LEFT JOIN content.courses_localized co
    ON co.course_id = c.id AND co.language = c.original_language
  WHERE s.uid = ${uid}

  UNION ALL
  SELECT 'tutorial', t.id::text, s.created_at,
    COALESCE(tl.title, tlo.title, t.name), t.name,
    t.category, t.subcategory,
    t.logo_url, 'logo.webp',
    t.last_commit
  FROM users.saved_items s
  JOIN content.tutorials t ON t.id = s.tutorial_id
  LEFT JOIN content.tutorials_localized tl
    ON tl.tutorial_id = t.id AND tl.language = ${language}
  LEFT JOIN content.tutorials_localized tlo
    ON tlo.tutorial_id = t.id AND tlo.language = t.original_language
  WHERE s.uid = ${uid}

  UNION ALL
  SELECT 'resource', r.id::text, s.created_at,
    x.title, x.title,
    r.category, NULL,
    r.path, x.image,
    r.last_commit
  FROM users.saved_items s
  JOIN content.resources r ON r.id = s.resource_id
  CROSS JOIN LATERAL (
    SELECT title, image FROM (
      SELECT COALESCE(bl.title, bo.title) AS title,
        COALESCE(bl.cover, bo.cover) AS image
      FROM content.books b
      LEFT JOIN content.books_localized bl
        ON bl.book_id = b.resource_id AND bl.language = ${language}
      LEFT JOIN content.books_localized bo
        ON bo.book_id = b.resource_id AND bo.original = true
      WHERE b.resource_id = r.id
      UNION ALL
      SELECT name, 'logo.webp' FROM content.podcasts WHERE resource_id = r.id
      UNION ALL
      SELECT name, 'logo.webp' FROM content.projects WHERE resource_id = r.id
      UNION ALL
      SELECT title, 'thumbnail.webp' FROM content.movies
      WHERE resource_id = r.id
      UNION ALL
      SELECT name, 'thumbnail.webp' FROM content.youtube_channels
      WHERE resource_id = r.id
      UNION ALL
      SELECT title, 'thumbnail.webp' FROM content.newsletters
      WHERE resource_id = r.id
      UNION ALL
      SELECT title, NULL FROM content.research_papers
      WHERE resource_id = r.id
      UNION ALL
      SELECT name, 'thumbnail.webp' FROM content.conferences
      WHERE resource_id = r.id
    ) AS named
    LIMIT 1
  ) AS x
  WHERE s.uid = ${uid}

  ORDER BY saved_at DESC
`;
