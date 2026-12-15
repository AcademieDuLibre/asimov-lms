/**
 * The teacher guide (option `teacherPage: 'guide'`): the links of its steps,
 * built from the academy's `teacherGuide` facts, and the copy of a text.
 * Kept out of the page so it stays a view.
 */
import type { TeacherGuide } from '#src/brands/schema.ts';

/** The content repository's address, without a trailing slash. */
const repository = (guide: TeacherGuide): string =>
  guide.contentRepository.replace(/\/+$/, '');

/**
 * A file of the content repository, on the branch pull requests target, in
 * GitHub's URL shape (`/blob/<branch>/<path>`).
 */
export const repositoryFile = (guide: TeacherGuide, path: string): string =>
  `${repository(guide)}/blob/${guide.branch}/${path}`;

/**
 * The documents the guide points to, at their paths in Plan ₿'s content
 * repository layout.
 */
export const guideLinks = (guide: TeacherGuide) => ({
  agents: repositoryFile(guide, 'docs/agents/AGENTS.md'),
  courseFormat: repositoryFile(guide, 'docs/course_documentation.md'),
  courseIds: repositoryFile(guide, 'docs/course_ID_rules.md'),
  teacherProfile: repositoryFile(
    guide,
    'tutorials/contribution/create-teacher-profile/en.md',
  ),
  issues: `${repository(guide)}/issues`,
});

/** The validator's command, run from a copy of the content repository. */
export const VALIDATE_COMMAND =
  'python3 scripts/validate_all.py --courses-only --no-report';

/**
 * Copies a text; false when the browser refuses (no Clipboard API on plain
 * http), so the page selects it for Ctrl+C instead.
 */
export const copyText = async (text: string): Promise<boolean> => {
  try {
    if (!navigator.clipboard?.writeText) return false;
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};
