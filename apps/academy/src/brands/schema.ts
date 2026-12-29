/**
 * The configuration of one academy built from this code: what it looks like
 * (`identity`) and what it does (`features`). An academy's
 * `brands/<id>/config.ts` states only what differs from the defaults below,
 * which are Plan ₿ Academy's: a config of `{}` is Plan ₿ Academy, pixel for
 * pixel and page for page.
 *
 * Plain TypeScript, no Vite: the vite config, the app and the unit tests read
 * it as is.
 */

import { isAccent } from './accent.ts';

/**
 * The visual identity. Files are named relative to the academy's folder
 * (`brands/<id>/`). A slot left out keeps Plan ₿ Academy's value, from
 * `packages/ui/src/brand/planb.ts`; `brand.vite.ts` builds the `brand`
 * module of `@blms/ui` from these slots, and pages draw them through
 * `@blms/ui` (`BrandLogo`, `ProgressMarker`, the loaders, `brand.*`).
 */
export interface Identity {
  /** Tab title, footer, meta tags. */
  siteName?: string;
  /**
   * The academy in one sentence: under its name when a link is shared, and
   * the page description where a page has none. Left out with a `siteName`
   * of its own: no sentence (Plan ₿ Academy's is its own).
   */
  description?: string;
  /**
   * The picture of a shared link whose page has none of its own (home,
   * glossary): a PNG, 1200 × 630, served at `/share-default.png`. Left out:
   * Plan ₿ Academy's.
   */
  shareImage?: string;
  /**
   * The academy's main colour, `#rrggbb`, in place of Plan ₿'s orange: every
   * orange shade of the UI is derived from it (`accent.ts`).
   */
  accent?: string;
  /** Horizontal logo, for light (`black`) and dark (`white`) backgrounds. */
  logo?: { black: string; white: string };
  /** The logo's mark alone (square, light background), in the header while the sidebar is folded. */
  logoMark?: string;
  /** Tab icon, in production and on testnet. */
  favicon?: string;
  /** Every loading visual: spinners, and the full-screen mark while the app boots. */
  loadingMark?: { black: string; orange: string; boot: string };
  /**
   * Where a learner is on a progress bar: an image (`file`), a vertical
   * rounded line in a colour, or nothing.
   */
  progressMarker?:
    | { kind: 'image'; file: string }
    | { kind: 'line'; color: string }
    | { kind: 'none' };
  /** Decoration in the corner of dialogs: a file, or null for none. */
  dialogCorner?: string | null;
  /**
   * The cover of a course book (book tab, page 1 of its PDF): colours and
   * the mark (a file) drawn at the top. Its `accent` is also the accent of
   * book-style quotes.
   */
  bookCover?: {
    background: string;
    halo: string;
    accent: string;
    text: string;
    mark: string;
  };
}

/**
 * Plan ₿ Academy sections an academy may not use, one switch each. A
 * section that is off loses its links, menu entries and blocks, and its
 * URLs send back home (`sections.ts`).
 */
export interface Sections {
  /** Events, tickets, Plan ₿ Week (`/events`), the bookings admin panel. */
  events: boolean;
  /** Personal calendar (`/calendar`). */
  calendar: boolean;
  /** Live classes (`/live-classes`). */
  liveClasses: boolean;
  /** Educator content, its guide and its administration. */
  educatorContent: boolean;
  /** Career portal (`/career-portal`) and its admin panel. */
  careerPortal: boolean;
  /** Certifications (`/certifications`). */
  certifications: boolean;
  /** Plan ₿ Conferences replays (`/resources/conferences`). */
  conferences: boolean;
  /** Plan ₿ Labs (`/plan-b-labs`). */
  labs: boolean;
  /** The About page (`/about`): Plan ₿'s own team and story. */
  about: boolean;
}

/** What the academy does. Every value has a default (Plan ₿ Academy's). */
export interface Features {
  /** Plan ₿ Academy sections, all on by default. */
  sections: Sections;
  /** The course tab row. */
  courseTabs: {
    /**
     * The presentation page of a course (`/courses/<name>-<id>`) is its
     * overview tab, first of the row, and `/courses/<id>/overview` sends to
     * it. Off: Plan ₿ Academy's separate overview tab.
     */
    overviewHome: boolean;
    /**
     * Tab ids that close the row, in this order, after every other tab
     * (feature tabs included). A tab the course does not have is skipped.
     * Empty: Plan ₿ Academy's order.
     */
    last: readonly string[];
  };
  /**
   * How a learner gets a course diploma. `'account'`: the course exam runs
   * on the server, tied to an account, the certificate is timestamped.
   * `'browser'`: anyone takes the exam in the browser (graded there, kept in
   * localStorage, nothing sent) and prints a self-issued, unverified
   * certificate (`src/features/diploma/`).
   */
  diploma: 'account' | 'browser';
  /**
   * Where the course exam, diploma and review live. `'chapters'`: in the
   * last chapters, where the markdown puts them. `'tabs'`: in three course
   * tabs, their chapters kept as cards leading to them
   * (`src/features/final-steps/`). `'tabs'` needs `diploma: 'browser'`.
   */
  finalSteps: 'chapters' | 'tabs';
  /**
   * Markdown quotes. `'planb'`: centred between big quote marks. `'book'`:
   * the course book's quote, an accent bar, a light tint, italic.
   */
  quoteStyle: 'planb' | 'book';
  /**
   * Chapter images. `'planb'`: shown at their own size. `'fit'`: on a phone
   * the whole text width, on a wider screen at most the column wide and 70%
   * of the screen high, centred (`src/features/image-style/`).
   */
  imageStyle: 'planb' | 'fit';
  /**
   * Book and film covers on resource cards. `'square'`: fitted in a framed
   * square, title on hover. `'book'`: the cover in its own shape, title and
   * author under it.
   */
  coverStyle: 'square' | 'book';
  /**
   * The top of a tutorial. `'back'`: a "‹ Category" back link. `'tabs'`:
   * the tutorial category tabs and a second bar with the category's
   * subcategories.
   */
  tutorialNav: 'back' | 'tabs';
  /** The course book tab, made in the browser (`src/features/book/`). */
  book: boolean;
  /** The AI pack course tab (`src/features/ai-pack/`). */
  aiPack: boolean;
  /** The sources course tab (`src/features/sources/`). */
  sources: boolean;
  /** The further reading course tab (`src/features/further/`). */
  furtherReading: boolean;
  /**
   * Glossary words of a chapter show their short definition in a bubble
   * (`src/features/glossary/`). `false`: upstream's glossary links.
   */
  glossaryBubbles: boolean;
  /**
   * A reader may report an error in a chapter: a flag in the header, a
   * « Report » pill on a selection, a short form (`src/features/report/`).
   * The API takes reports with `CONTENT_REPORTS=true`. `false`: no flag, no
   * pill.
   */
  contentReports: boolean;
  /**
   * A user may delete the account from the settings: a short survey, the
   * word to type, then the account is closed and its data erased after a
   * grace period (`src/features/account-deletion/`). `false`: no block.
   */
  accountDeletion: boolean;
  /**
   * A user keeps courses, tutorials and resources for later: a bookmark
   * button on their pages and a « My library » page next to « My courses »
   * (`src/features/library/`). The API serves it with `LIBRARY=true`.
   * `false`: no button, no page.
   */
  library: boolean;
  /**
   * The chapter's side panel (`src/features/side-panel/`): a rail of tools
   * on the right (icon and name) and, beside the page's frame, the panel of
   * the tool chosen (the course plan, the chapter's tools); a pill per tool
   * on a phone. `false`:
   * upstream's right column, shown from 1536 px.
   */
  sidePanel: boolean;
  /**
   * Origins serving the simulator engine, e.g. `https://simulator.example`.
   * A mission link to one of them opens the simulator beside the course;
   * empty: every mission link stays a plain link.
   */
  simulatorOrigins: readonly string[];
  /**
   * The chapter mentor, an AI chat that needs the API's `GROQ_API_KEY`.
   * `true`: upstream's rule, shown on test and development environments.
   * `false`: never shown.
   */
  mentor: boolean;
  /**
   * The « Become a teacher » page and its footer pill. `'planb'`: Plan ₿
   * Academy's page. `'guide'`: a guide to propose a course through the
   * content repository (`src/features/teacher-guide/`, set by
   * `teacherGuide`). `'off'`: no page, no pill, the URL sends back home.
   */
  teacherPage: 'planb' | 'guide' | 'off';
  /** What the teacher guide points to, when `teacherPage` is `'guide'`. */
  teacherGuide: TeacherGuide;
}

/** The facts of an academy's teacher guide. */
export interface TeacherGuide {
  /**
   * The public content repository, e.g. `https://github.com/org/content`: a
   * GitHub repository with Plan ₿'s content layout (`docs/`, `tutorials/`,
   * `scripts/validate_all.py`), since the guide links to its files there.
   */
  contentRepository: string;
  /** The branch a pull request targets. */
  branch: string;
  /** The licence every course is published under. */
  licence: { name: string; url: string };
  /** `false`: the guide says paid courses and commercial offers are not taken. */
  paidCourses: boolean;
  /** `false`: the guide stops at « write to us », no pull request steps. */
  pullRequests: boolean;
  /** The platform's public code, to run one's own academy; null hides it. */
  codeRepository: string | null;
}

/** What an academy's `config.ts` writes: only what differs from the defaults. */
export interface BrandInput {
  identity?: Identity;
  features?: Partial<
    Omit<Features, 'sections' | 'courseTabs' | 'teacherGuide'>
  > & {
    sections?: Partial<Sections>;
    courseTabs?: Partial<Features['courseTabs']>;
    teacherGuide?: Partial<TeacherGuide>;
  };
}

/** An academy, resolved: its folder name, its identity, every feature set. */
export interface BrandConfig {
  id: string;
  identity: Identity;
  features: Features;
}

/** Plan ₿ Academy's features: the default of every academy. */
export const DEFAULT_FEATURES: Features = {
  sections: {
    events: true,
    calendar: true,
    liveClasses: true,
    educatorContent: true,
    careerPortal: true,
    certifications: true,
    conferences: true,
    labs: true,
    about: true,
  },
  courseTabs: { overviewHome: false, last: [] },
  diploma: 'account',
  finalSteps: 'chapters',
  quoteStyle: 'planb',
  imageStyle: 'planb',
  coverStyle: 'square',
  tutorialNav: 'back',
  book: false,
  aiPack: false,
  sources: false,
  furtherReading: false,
  glossaryBubbles: false,
  contentReports: false,
  accountDeletion: false,
  library: false,
  sidePanel: false,
  simulatorOrigins: [],
  mentor: true,
  teacherPage: 'planb',
  teacherGuide: {
    contentRepository:
      'https://github.com/PlanB-Network/bitcoin-educational-content',
    branch: 'dev',
    licence: {
      name: 'CC BY-SA 4.0',
      url: 'https://creativecommons.org/licenses/by-sa/4.0/',
    },
    paidCourses: true,
    pullRequests: true,
    codeRepository:
      'https://github.com/PlanB-Network/bitcoin-learning-management-system',
  },
};

/** Typed config of an academy (`export default defineBrand({ … })`). */
export const defineBrand = (input: BrandInput): BrandInput => input;

const IDENTITY_KEYS: readonly (keyof Identity)[] = [
  'siteName',
  'description',
  'shareImage',
  'accent',
  'logo',
  'logoMark',
  'favicon',
  'loadingMark',
  'progressMarker',
  'dialogCorner',
  'bookCover',
];

const unknownKeys = (
  value: object | undefined,
  known: readonly string[],
): string[] => Object.keys(value ?? {}).filter((key) => !known.includes(key));

const isOrigin = (origin: string): boolean => {
  try {
    const url = new URL(origin);
    return (
      (url.protocol === 'https:' || url.protocol === 'http:') &&
      url.origin === origin.replace(/\/$/, '')
    );
  } catch {
    return false;
  }
};

const isWebUrl = (value: string): boolean => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
};

/** The mistakes of a resolved config, as short sentences (none = valid). */
export const brandErrors = (
  input: BrandInput,
  features: Features,
): string[] => {
  const errors = [
    ...unknownKeys(input, ['identity', 'features']).map(
      (key) => `unknown key "${key}"`,
    ),
    ...unknownKeys(input.identity, IDENTITY_KEYS).map(
      (key) => `unknown identity key "${key}"`,
    ),
    ...(input.identity?.shareImage !== undefined &&
    !input.identity.shareImage.endsWith('.png')
      ? [`shareImage: "${input.identity.shareImage}" is not a PNG`]
      : []),
    ...unknownKeys(input.features, Object.keys(DEFAULT_FEATURES)).map(
      (key) => `unknown feature "${key}"`,
    ),
    ...unknownKeys(
      input.features?.sections,
      Object.keys(DEFAULT_FEATURES.sections),
    ).map((key) => `unknown section "${key}"`),
    ...unknownKeys(
      input.features?.courseTabs,
      Object.keys(DEFAULT_FEATURES.courseTabs),
    ).map((key) => `unknown courseTabs key "${key}"`),
    ...features.simulatorOrigins
      .filter((origin) => !isOrigin(origin))
      .map((origin) => `simulatorOrigins: "${origin}" is not an origin`),
    ...unknownKeys(
      input.features?.teacherGuide,
      Object.keys(DEFAULT_FEATURES.teacherGuide),
    ).map((key) => `unknown teacherGuide key "${key}"`),
    ...(
      [
        ['contentRepository', features.teacherGuide.contentRepository],
        ['licence.url', features.teacherGuide.licence.url],
        ['codeRepository', features.teacherGuide.codeRepository],
      ] as const
    )
      .filter(([, url]) => url !== null && !isWebUrl(url))
      .map(
        ([key, url]) => `teacherGuide.${key}: "${url}" is not a web address`,
      ),
  ];
  if (features.finalSteps === 'tabs' && features.diploma !== 'browser') {
    errors.push('finalSteps "tabs" needs diploma "browser"');
  }
  const accent = input.identity?.accent;
  if (accent !== undefined && !isAccent(accent)) {
    errors.push(`accent "${accent}" is not a #rrggbb colour`);
  }
  return errors;
};

/**
 * An academy's config with every default filled in. Throws, naming the
 * academy, on a mistake: a build never runs a half-understood config.
 */
export const resolveBrand = (id: string, input: BrandInput): BrandConfig => {
  const features: Features = {
    ...DEFAULT_FEATURES,
    ...input.features,
    sections: { ...DEFAULT_FEATURES.sections, ...input.features?.sections },
    courseTabs: {
      ...DEFAULT_FEATURES.courseTabs,
      ...input.features?.courseTabs,
    },
    teacherGuide: {
      ...DEFAULT_FEATURES.teacherGuide,
      ...input.features?.teacherGuide,
    },
  };
  const errors = brandErrors(input, features);
  if (errors.length > 0) {
    throw new Error(
      `Academy "${id}" (src/brands/${id}/config.ts): ${errors.join('; ')}`,
    );
  }
  return { id, identity: { ...input.identity }, features };
};
