import { sql } from '@blms/database';
import type { ChangedFile } from '@blms/types';

import type { Language } from '../../const.js';
import type { Dependencies } from '../../dependencies.js';
import type { ChangedContent } from '../../types.js';
import { getContentType, getRelativePath } from '../../utils.js';

import { createProcessChangedBet } from './categories/bet.js';
import { createProcessChangedBook } from './categories/books.js';
import { createProcessChangedCalendar } from './categories/calendar.js';
import { createProcessChangedConference } from './categories/conferences.js';
import { createProcessChangedGlossaryWord } from './categories/glossary.js';
import { createProcessChangedMovie } from './categories/movies.js';
import { createProcessChangedNewsletter } from './categories/newsletters.js';
import { createProcessChangedPaper } from './categories/papers.js';
import { createProcessChangedPodcast } from './categories/podcasts.js';
import { createProcessChangedProject } from './categories/projects.js';
import { createProcessChangedYoutubeChannel } from './categories/youtubeChannels.js';
import type { ResourceCategory } from './const.js';
import { assertSupportedCategoryPath } from './const.js';

interface ResourceDetails {
  category: ResourceCategory;
  path: string;
  fullPath: string;
  language?: Language;
}

export interface BaseResource {
  contributor_names?: string[];
}

export interface ChangedResource extends ChangedContent {
  category: ResourceCategory;
}

/**
 * Parse resource details from path
 *
 * @param path - Path of the file
 * @returns Resource details
 */
const parseDetailsFromPath = (path: string): ResourceDetails => {
  const pathElements = path.split('/');

  // Validate that the path has at least 3 elements (resources/category/name)
  if (pathElements.length < 3) {
    throw new Error('Invalid resource path');
  }

  // Validate that the file is located under a supported resource category directory
  const categorySubpath = pathElements[1];
  assertSupportedCategoryPath(categorySubpath);

  return {
    category: categorySubpath,
    fullPath: pathElements.join('/'),
    language: pathElements[3].replace(/\..*/, '').toLowerCase() as Language,
    path: pathElements.slice(0, 3).join('/'),
  };
};

export const groupByResource = (files: ChangedFile[], errors: string[]) => {
  // Filter the resource files
  const resourceFiles = files.filter(
    (item) => getContentType(item.path) === 'resources',
  );

  const groupedResources = new Map<string, ChangedResource>();

  for (const file of resourceFiles) {
    try {
      const {
        category,
        path: resourcePath,
        fullPath,
        language,
      } = parseDetailsFromPath(file.path);

      const resource: ChangedResource = groupedResources.get(resourcePath) || {
        category,
        files: [],
        fullPath,
        path: resourcePath,
        type: 'resources',
      };

      resource.files.push({
        ...file,
        language,
        path: getRelativePath(file.path, resourcePath),
      });

      groupedResources.set(resourcePath, resource);
    } catch {
      errors.push(`Unsupported path ${file.path}, skipping file...`);
    }
  }

  const groupedResourceValues = [...groupedResources.values()];

  // Return projects first
  return [
    ...groupedResourceValues.filter((resource) =>
      resource.path.startsWith('resources/projects'),
    ),
    ...groupedResourceValues.filter(
      (resource) => !resource.path.startsWith('resources/projects'),
    ),
  ];
};

export const createUpdateResources = (
  dependencies: Pick<Dependencies, 'postgres' | 's3'>,
) => {
  return async (resource: ChangedResource, errors: string[]) => {
    const mapHandlers = {
      bet: createProcessChangedBet,
      books: createProcessChangedBook,
      calendar: createProcessChangedCalendar,
      channels: createProcessChangedYoutubeChannel,
      conferences: createProcessChangedConference,
      glossary: createProcessChangedGlossaryWord,
      movies: createProcessChangedMovie,
      newsletters: createProcessChangedNewsletter,
      podcasts: createProcessChangedPodcast,
      projects: createProcessChangedProject,
      papers: createProcessChangedPaper,
    } as const;

    const handler = mapHandlers[resource.category];
    return handler(dependencies, errors)(resource);
  };
};

/** The resource folders a sync read, and those whose files failed. */
export interface ResourcesRead {
  paths: string[];
  failedPaths: string[];
}

/**
 * Updates every resource the sync read. A folder counts as read even when its
 * files failed: `createDeleteRemovedResources` never removes it.
 */
export const updateEveryResource = async (
  resources: readonly ChangedResource[],
  updateResource: (
    resource: ChangedResource,
    errors: string[],
  ) => Promise<unknown>,
  errors: string[],
): Promise<ResourcesRead> => {
  const read: ResourcesRead = { paths: [], failedPaths: [] };
  for (const resource of resources) {
    const errorCount = errors.length;
    await updateResource(resource, errors);
    read.paths.push(resource.path);
    if (errors.length > errorCount) read.failedPaths.push(resource.path);
  }
  return read;
};

/**
 * Removes the resources whose folder is gone from the repository. Runs on
 * every sync, after the courses, events and tutorials that may point to a
 * project: the sweep below only runs after a sync without any error, so a
 * resource deleted from the repository stayed served while any other file
 * failed. Only absent folders go, never a resource whose file failed to read.
 * A failed folder the database does not know yet may be a renamed one whose
 * row still holds its old path: its whole category is then kept until it
 * reads again. A course still naming a removed project is a content error.
 */
export const createDeleteRemovedResources = ({
  postgres,
}: Pick<Dependencies, 'postgres'>) => {
  return async ({ paths, failedPaths }: ResourcesRead, errors: string[]) => {
    // nothing read: never empty the table
    if (paths.length === 0) return;
    try {
      await postgres.exec(sql`
        DELETE FROM content.resources
        WHERE NOT (path = ANY(${paths}))
          AND NOT (category = ANY(
            SELECT split_part(failed.path, '/', 2)
            FROM unnest(${failedPaths}::text[]) AS failed(path)
            WHERE NOT EXISTS (
              SELECT 1 FROM content.resources AS known
              WHERE known.path = failed.path
            )
          ))
      `);
    } catch {
      errors.push('Error deleting removed resources');
    }
  };
};

export const createDeleteResources = ({
  postgres,
}: Pick<Dependencies, 'postgres'>) => {
  return async (sync_date: number, errors: string[]) => {
    try {
      await postgres.exec(
        sql`DELETE FROM content.resources WHERE last_sync < ${sync_date}
      `,
      );
    } catch {
      errors.push('Error deleting resources');
    }
  };
};
