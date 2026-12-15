// The sitemap, so that search engines find every public page

import {
  createGetSitemapPages,
  SITEMAP_KINDS,
  SITEMAP_MAX_URLS,
  type SitemapRow,
  sitemapIndexXml,
  sitemapLanguages,
  sitemapUrls,
  sitemapXml,
} from '@blms/service-content';
import type { Response, Router } from 'express';

import type { Dependencies } from '#src/dependencies.js';

/** The pages are read again at most once an hour: the content changes by syncs. */
const TTL_MS = 60 * 60 * 1000;
/** After a failed read, the database is asked again at most once a minute. */
const RETRY_MS = 60 * 1000;

/**
 * `GET /api/sitemap.xml`: the index, one sitemap per language of the site;
 * `GET /api/sitemaps/:lang.xml`: the addresses of a language;
 * `GET /api/robots.txt`: the robots.txt that names the index. The front
 * serves them at `/sitemap.xml`, `/sitemaps/` and `/robots.txt`. Every
 * address starts with the instance's `DOMAIN_URL`.
 */
export const createRestSitemapRoutes = (
  dependencies: Dependencies,
  router: Router,
  { domain, exclude }: { domain: string; exclude: string[] },
) => {
  const unknown = exclude.filter(
    (section) => !(SITEMAP_KINDS as readonly string[]).includes(section),
  );
  if (unknown.length > 0) {
    console.warn(
      `SITEMAP_EXCLUDE: unknown section(s) ${unknown.join(', ')}; known: ${SITEMAP_KINDS.join(', ')}`,
    );
  }

  const getPages = createGetSitemapPages(dependencies);
  // The last pages read, served while a new read fails
  let last: SitemapRow[] | null = null;
  let cache: { until: number; rows: Promise<SitemapRow[]> } | null = null;
  const read = async (): Promise<SitemapRow[]> => {
    try {
      last = await getPages();
      return last;
    } catch (error) {
      if (cache) cache.until = Date.now() + RETRY_MS;
      if (!last) throw error;
      console.error('Sitemap: the pages could not be read again:', error);
      return last;
    }
  };
  const pages = () => {
    if (!cache || Date.now() > cache.until) {
      cache = { rows: read(), until: Date.now() + TTL_MS };
    }
    return cache.rows;
  };

  const send = (res: Response, body: string) => {
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(body);
  };

  router.get('/robots.txt', (_req, res) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(
      `User-agent: *\nDisallow: /*/dashboard\n\nSitemap: ${domain.replace(/\/+$/, '')}/sitemap.xml\n`,
    );
  });

  router.get('/sitemap.xml', async (_req, res) => {
    try {
      send(res, sitemapIndexXml(domain, sitemapLanguages(await pages())));
    } catch (error) {
      console.error('Sitemap unavailable:', error);
      res.status(503).end();
    }
  });

  router.get('/sitemaps/:file', async (req, res) => {
    const language = /^([a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})*)\.xml$/.exec(
      req.params.file,
    )?.[1];
    try {
      const rows = await pages();
      if (!language || !sitemapLanguages(rows).includes(language)) {
        res.status(404).end();
        return;
      }
      const urls = sitemapUrls(rows, { domain, exclude, language });
      if (urls.length > SITEMAP_MAX_URLS) {
        console.warn(
          `Sitemap ${language}: ${urls.length} addresses, only the first ${SITEMAP_MAX_URLS} are listed`,
        );
      }
      send(res, sitemapXml(urls.slice(0, SITEMAP_MAX_URLS)));
    } catch (error) {
      console.error('Sitemap unavailable:', error);
      res.status(503).end();
    }
  });

  return router;
};
