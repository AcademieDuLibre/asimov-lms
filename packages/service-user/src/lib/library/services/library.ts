import type { LibraryItem, LibraryItemRef } from '@blms/types';
import { TRPCError } from '@trpc/server';

import type { Dependencies } from '#src/dependencies.js';

import {
  getLibraryIdsQuery,
  getLibraryQuery,
  removeCourseQuery,
  removeResourceQuery,
  removeTutorialQuery,
  saveCourseQuery,
  saveResourceQuery,
  saveTutorialQuery,
} from '../queries/library.js';

/** How many items a library holds at most. */
export const LIBRARY_MAX_ITEMS = 1000;

const saveQueries = {
  course: saveCourseQuery,
  resource: saveResourceQuery,
  tutorial: saveTutorialQuery,
};

const removeQueries = {
  course: removeCourseQuery,
  resource: removeResourceQuery,
  tutorial: removeTutorialQuery,
};

/** What the user has kept, newest first (the buttons' state). */
export const createGetLibraryIds = ({ postgres }: Dependencies) => {
  return async (uid: string): Promise<LibraryItemRef[]> =>
    postgres.exec(getLibraryIdsQuery(uid));
};

/** The library's cards, newest first, titled in `language` when it can be. */
export const createGetLibrary = ({ postgres }: Dependencies) => {
  return async ({
    uid,
    language,
  }: {
    uid: string;
    language: string;
  }): Promise<LibraryItem[]> => {
    const rows = await postgres.exec(getLibraryQuery(uid, language));
    return rows.flatMap((row) =>
      row.title
        ? [
            {
              ...row,
              title: row.title,
              urlName: row.urlName ?? row.title,
            },
          ]
        : [],
    );
  };
};

/**
 * Keeps an item in the user's library. NOT_FOUND when the item does not
 * exist (or is a resource without a page of its own), TOO_MANY_REQUESTS
 * when the library is full; keeping it twice keeps one.
 */
export const createSaveLibraryItem = ({ postgres }: Dependencies) => {
  return async ({ uid, item }: { uid: string; item: LibraryItemRef }) => {
    const kept = await postgres.exec(getLibraryIdsQuery(uid));
    if (kept.some((entry) => entry.kind === item.kind && entry.id === item.id)) {
      return;
    }
    if (kept.length >= LIBRARY_MAX_ITEMS) {
      throw new TRPCError({
        code: 'TOO_MANY_REQUESTS',
        message: 'The library is full',
      });
    }

    const [{ found }] = await postgres.exec(
      saveQueries[item.kind](uid, item.id),
    );
    if (!found) {
      throw new TRPCError({ code: 'NOT_FOUND' });
    }
  };
};

/** Takes an item out of the user's library; nothing when it is not there. */
export const createRemoveLibraryItem = ({ postgres }: Dependencies) => {
  return async ({ uid, item }: { uid: string; item: LibraryItemRef }) => {
    await postgres.exec(removeQueries[item.kind](uid, item.id));
  };
};
