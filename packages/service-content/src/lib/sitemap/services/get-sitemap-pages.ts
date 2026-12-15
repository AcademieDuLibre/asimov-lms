import type { Dependencies } from '../../dependencies.js';
import {
  getSitemapPagesQuery,
  type SitemapRow,
} from '../queries/sitemap-pages.js';

/** Every public page of the content, with what its address is made of. */
export const createGetSitemapPages = ({ postgres }: Dependencies) => {
  return (): Promise<SitemapRow[]> => postgres.exec(getSitemapPagesQuery());
};
