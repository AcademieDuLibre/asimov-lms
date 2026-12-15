/// <reference types="mocha" />

import assert from 'node:assert';

import type { TeacherGuide } from '#src/brands/schema.ts';

import { guideLinks, repositoryFile } from './teacher-guide.ts';

const guide = (contentRepository: string): TeacherGuide => ({
  contentRepository,
  branch: 'dev',
  licence: { name: 'CC BY-SA 4.0', url: 'https://example.org/licence' },
  paidCourses: false,
  pullRequests: true,
  codeRepository: null,
});

describe('teacher guide: links', () => {
  it('point to a file on the branch pull requests target', () => {
    assert.strictEqual(
      repositoryFile(guide('https://github.com/org/content'), 'docs/a.md'),
      'https://github.com/org/content/blob/dev/docs/a.md',
    );
  });

  it('drop the trailing slashes of the repository', () => {
    const links = guideLinks(guide('https://github.com/org/content//'));
    assert.strictEqual(
      links.courseFormat,
      'https://github.com/org/content/blob/dev/docs/course_documentation.md',
    );
    assert.strictEqual(links.issues, 'https://github.com/org/content/issues');
  });
});
