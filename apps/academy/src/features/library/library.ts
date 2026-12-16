/**
 * The library (option `library`): a user keeps courses, tutorials and
 * resources for later, from a bookmark on their pages, and finds them on the
 * « My library » page. The server keeps the list (`user.library`).
 */
import type { LibraryItem, LibraryItemRef } from '@blms/types';

export type LibraryKind = LibraryItemRef['kind'];

/** The page's filter: everything, or one kind. */
export type LibraryFilter = 'all' | LibraryKind;

export const LIBRARY_FILTERS: readonly LibraryFilter[] = [
  'all',
  'course',
  'tutorial',
  'resource',
];

/** Whether `item` is in the kept list. */
export const isKept = (
  kept: readonly LibraryItemRef[] | undefined,
  item: LibraryItemRef,
): boolean =>
  !!kept?.some((entry) => entry.kind === item.kind && entry.id === item.id);

/** The items the filter shows, in the server's order (newest first). */
export const filterItems = (
  items: readonly LibraryItem[],
  filter: LibraryFilter,
): LibraryItem[] =>
  filter === 'all' ? [...items] : items.filter((item) => item.kind === filter);

/**
 * The address of an item's page, or null when it cannot be made. `urlName`
 * makes a name fit an address (`formatNameForURL`, passed in so the unit
 * tests need no build of `@blms/shared`).
 */
export const itemHref = (
  item: LibraryItem,
  urlName: (name: string) => string,
): string | null => {
  const slug = `${urlName(item.urlName)}-${item.id}`;
  switch (item.kind) {
    case 'course': {
      return `/courses/${slug}`;
    }
    case 'tutorial': {
      return item.category && item.subcategory
        ? `/tutorials/${item.category}/${item.subcategory}/${slug}`
        : null;
    }
    case 'resource': {
      return item.category ? `/resources/${item.category}/${slug}` : null;
    }
  }
};
