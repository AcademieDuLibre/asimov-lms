/// <reference types="mocha" />

import assert from 'node:assert';

import type { Dependencies } from '../../dependencies.js';

import { type ChangedCourse, createUpdateCourses } from './index.js';

const file = (path: string, content: string, language?: string) => ({
  commit: 'abc',
  language,
  load: () => Promise.resolve(Buffer.from(content)),
  path,
  time: 1,
});

/** The queries a course's sync runs, as text. */
const sync = async () => {
  const queries: string[] = [];
  const transaction = (strings: readonly string[]) => {
    queries.push(strings.join('?'));
    return Promise.resolve([{ id: 'course-id' }]);
  };
  const postgres = {
    begin: (run: (tx: unknown) => Promise<unknown>) => run(transaction),
  } as unknown as Dependencies['postgres'];

  const course = {
    files: [
      file(
        'course.yml',
        'id: course-id\noriginal_language: en\nprofessors_id: []\n',
      ),
      file(
        'en.md',
        '---\nname: A course\ngoal: A goal\n---\nIntro\n+++\n',
        'en',
      ),
    ],
    fullPath: 'courses/abc101',
    index: 'abc101',
    path: 'courses/abc101',
    type: 'courses',
  } as unknown as ChangedCourse;

  const errors: string[] = [];
  await createUpdateCourses({ postgres })(course, undefined, errors);
  return { errors, queries };
};

describe('createUpdateCourses', () => {
  it('stamps a translation with the sync time, new or updated', async () => {
    const { errors, queries } = await sync();
    assert.deepStrictEqual(errors, []);
    const localized = queries.find((text) =>
      text.includes('INSERT INTO content.courses_localized'),
    );
    assert.ok(localized);
    const [insert, update] = localized.split('ON CONFLICT');
    assert.match(insert, /raw_description, last_sync\s*\)/);
    assert.match(insert, /NOW\(\)\s*\)\s*$/);
    assert.match(update, /last_sync = NOW\(\)/);
  });
});
