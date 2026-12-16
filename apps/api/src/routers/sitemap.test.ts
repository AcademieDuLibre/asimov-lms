/// <reference types="mocha" />

import assert from 'node:assert';

import { createPostgresClient } from '@blms/database';
import { type Handler, type Request, type Response, Router } from 'express';

import type { Dependencies } from '#src/dependencies.js';

import { createRestSitemapRoutes } from './rest/sitemap.js';

// Initialise the module-level `sql` helper. No connection is opened: the fake
// client below never executes a query.
createPostgresClient({
  database: 'test',
  host: '127.0.0.1',
  password: 'test',
  port: 1,
  username: 'test',
});

const DOMAIN = 'https://academy.example';

const ROWS = [
  {
    id: 'btc101',
    kind: 'courses',
    language: 'fr',
    name: 'BTC',
    parent: null,
    subparent: null,
    updated: null,
  },
];

// Mounts the sitemap routes on a router whose database answers `read`;
// returns how to call a path and how many times the pages were read.
const startApp = (read: () => Promise<unknown>) => {
  let reads = 0;
  const dependencies = {
    postgres: {
      exec: () => {
        reads += 1;
        return read();
      },
    },
  } as unknown as Dependencies;

  const router = Router();
  createRestSitemapRoutes(dependencies, router, {
    domain: DOMAIN,
    exclude: [],
  });
  const routes = (
    router.stack as Array<{
      route?: { path: string; stack: Array<{ handle: Handler }> };
    }>
  ).flatMap((layer) => (layer.route ? [layer.route] : []));

  return {
    close: () => {},
    get: async (path: string, headers: Record<string, string> = {}) => {
      const file = /^\/sitemaps\/(.+)$/.exec(path)?.[1];
      const route = routes.find((r) =>
        file ? r.path === '/sitemaps/:file' : r.path === path,
      );
      assert.ok(route, `no route for ${path}`);
      const result = { body: '', status: 200 };
      const res = {
        end: (body?: string) => {
          result.body = body ?? '';
          return res;
        },
        send: (body: string) => {
          result.body = body;
          return res;
        },
        setHeader: () => res,
        status: (code: number) => {
          result.status = code;
          return res;
        },
      };
      const req = { headers, params: { file } };
      await route.stack[0].handle(
        req as unknown as Request,
        res as unknown as Response,
        () => {},
      );
      return result;
    },
    reads: () => reads,
  };
};

describe('REST sitemap routes', () => {
  it('names the sitemap at DOMAIN_URL in robots.txt, whatever the request says', async () => {
    const app = startApp(async () => ROWS);
    try {
      const robots = await app.get('/robots.txt', {
        'X-Forwarded-Proto': 'https://attacker.example/s.xml#',
      });
      assert.equal(robots.status, 200);
      assert.ok(
        robots.body.includes(`Sitemap: ${DOMAIN}/sitemap.xml\n`),
        robots.body,
      );
      assert.ok(!robots.body.includes('attacker'));
    } finally {
      app.close();
    }
  });

  it('serves the index and a language, 404 for another, and reads the pages once', async () => {
    const app = startApp(async () => ROWS);
    try {
      const index = await app.get('/sitemap.xml');
      assert.equal(index.status, 200);
      assert.ok(index.body.includes(`<loc>${DOMAIN}/sitemaps/fr.xml</loc>`));

      const fr = await app.get('/sitemaps/fr.xml');
      assert.equal(fr.status, 200);
      assert.ok(fr.body.includes(`<loc>${DOMAIN}/fr/courses/btc-btc101</loc>`));

      assert.equal((await app.get('/sitemaps/de.xml')).status, 404);
      assert.equal((await app.get('/sitemaps/fr.txt')).status, 404);
      assert.equal(app.reads(), 1);
    } finally {
      app.close();
    }
  });

  it('answers 503 when the pages cannot be read, without asking again at once', async () => {
    const error = console.error;
    console.error = () => {};
    const app = startApp(async () => {
      throw new Error('database down');
    });
    try {
      assert.equal((await app.get('/sitemap.xml')).status, 503);
      assert.equal((await app.get('/sitemaps/fr.xml')).status, 503);
      assert.equal(app.reads(), 1);
    } finally {
      console.error = error;
      app.close();
    }
  });
});
