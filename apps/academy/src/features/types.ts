import type {
  CourseChapterResponse,
  CourseResponse,
  CourseSources,
} from '@blms/types';
import type { ComponentType, ReactNode } from 'react';

/**
 * What a feature can add to the LMS. Every part is optional and
 * switches on from the content (a key, a link, a file): a course without
 * the data looks exactly like it does on Plan ₿ Academy.
 *
 * Components are loaded lazily (`load`), so the registry stays a plain
 * TypeScript module: the unit tests import it without a browser, and a
 * feature's code is only fetched when a page needs it.
 */

/** Values read from a link's URL (for example the bench and the mission). */
export type LinkParams = Readonly<Record<string, string>>;

export interface LinkUpgradeProps {
  href: string;
  params: LinkParams;
  /** The link text written in the chapter. */
  children?: ReactNode;
}

export interface ChapterToolProps {
  chapter: CourseChapterResponse;
}

type LazyComponent<P> = () => Promise<{ default: ComponentType<P> }>;

/**
 * Course data some tabs need beyond `getCourse`, loaded once by the pages
 * that draw the tab row (`useCourseFeatureData`) and passed down with the
 * course. Absent or false while unknown.
 */
export interface CourseFeatureData {
  /** The course has verified facts (`sources/sources.yml`). */
  hasSourceFacts?: boolean;
}

/**
 * What the side panel has loaded for its tools to know whether they have
 * something to show for a chapter. Absent while unknown.
 */
export interface ChapterToolData {
  /** The course, with its chapters' markdown. */
  course?: Pick<CourseResponse, 'parts'>;
  /** The course's verified facts (`sources.yml`); null: none. */
  sources?: CourseSources | null;
  /** The glossary's words. */
  glossary?: Iterable<{
    fileName: string;
    term: string;
    definition: string;
    shortDefinition: string | null;
  }>;
}

/** (a) A course tab, shown when the course has the data it needs. */
export interface FeatureTab {
  /** Unique among the course tabs (upstream ones included). */
  id: string;
  /** Locale key of the tab's name (`features.<feature>.tab`). */
  label: string;
  /**
   * Which language names the tab: the interface's (default: the key is
   * left to the course navbar, like upstream's tabs) or the course's (the
   * key is translated in the course language by `getFeatureTabs`).
   */
  labelIn?: 'course' | 'interface';
  /** Path under `/courses/<courseId>/`, served by a route the feature adds. */
  path: string;
  onlyForLoggedIn?: boolean;
  appliesTo: (course: CourseResponse, data?: CourseFeatureData) => boolean;
}

/**
 * (b) A link upgrade: a plain markdown link in a chapter whose URL matches
 * becomes the feature's component. Academy, which does not know it, shows
 * the plain link.
 */
export interface FeatureLink {
  /** The link's parameters when the URL is one of this feature's, else null. */
  match: (href: string) => LinkParams | null;
  load: LazyComponent<LinkUpgradeProps>;
}

/**
 * (c) A tool of the chapter page: in the side panel (option `sidePanel`),
 * else in the right column.
 */
export interface FeatureTool {
  /** Locale key of the tool's name (`features.<feature>.tool`). */
  label: string;
  /** Its icon in the side panel's rail and on its phone pill. */
  icon: ComponentType<{ className?: string }>;
  /** True when the tool has something to show for this chapter. */
  appliesTo: (
    chapter: CourseChapterResponse,
    data?: ChapterToolData,
  ) => boolean;
  load: LazyComponent<ChapterToolProps>;
}

export interface Feature {
  /** Unique, stable: also the key of the feature's own data later. */
  id: string;
  tab?: FeatureTab;
  link?: FeatureLink;
  tool?: FeatureTool;
}
