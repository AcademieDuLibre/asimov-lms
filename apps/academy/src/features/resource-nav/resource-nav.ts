/**
 * The bar above a resource's page (a book, a film, a podcast…), option
 * `resourceTabs`. Upstream shows a single link back to the resource's
 * category. With the option, a desktop keeps the resources' tabs there, as on
 * the lists, the resource's category lit: the reader moves to any category
 * without going back first. A phone keeps the link back: the tabs take a
 * menu's room there, the link one tap.
 *
 * Plain TypeScript, no React: the unit tests import it as is.
 */
import { academy } from '../../brands/academy.ts';
import type { Features } from '../../brands/schema.ts';

export interface BackLink {
  text: string;
  href: string;
}

export interface NavTab {
  id: string;
  label: string;
  href: string;
}

/** What the page's layout takes: the tabs, or the link back. */
export type ResourceNav = { tabs: NavTab[] } | { backLink: BackLink };

export const resourceNav = (
  backLink: BackLink,
  tabs: NavTab[],
  wide: boolean,
  features: Pick<Features, 'resourceTabs'> = academy.features,
): ResourceNav => (features.resourceTabs && wide ? { tabs } : { backLink });
