/// <reference types="mocha" />

import assert from 'node:assert';

import { createPostgresClient } from '@blms/database';

import type { Dependencies } from '../../dependencies.js';
import type { ContentReportListRow } from '../queries/content-reports.js';
import {
  createListContentReports,
  createSetContentReportStatus,
} from './review-content-reports.js';

// Initialise the module-level `sql` helper. No connection is opened: the fake
// client below never executes a query.
createPostgresClient({
  database: 'test',
  host: '127.0.0.1',
  password: 'test',
  port: 1,
  username: 'test',
});

// `answers` answers each query in turn; queries and their values are kept.
const fakePostgres = (answers: unknown[][]) => {
  const queries: Array<{ text: string; values: unknown[] }> = [];
  const postgres = {
    exec: async (query: { strings: readonly string[]; args: unknown[] }) => {
      queries.push({ text: query.strings.join('?'), values: query.args });
      return answers.shift() ?? [];
    },
  } as unknown as Dependencies['postgres'];
  return { postgres, queries };
};

const row = (over: Partial<ContentReportListRow>): ContentReportListRow => ({
  id: 'r1',
  createdAt: new Date(0),
  updatedAt: new Date(0),
  status: 'new',
  page: '/en/courses/course/chapter',
  courseId: 'course',
  chapterId: 'chapter',
  courseName: 'The course',
  chapterTitle: 'The chapter',
  language: 'en',
  kind: 'typo',
  passageText: null,
  passageBefore: null,
  passageAfter: null,
  details: null,
  email: null,
  device: 'desktop',
  count: 1,
  ...over,
});

describe('content reports: the review side', () => {
  it('lists a view with the passage as one field', async () => {
    const { postgres } = fakePostgres([
      [
        row({
          passageText: 'a typo',
          passageBefore: 'here is',
          passageAfter: null,
        }),
        row({ id: 'r2' }),
      ],
      [],
    ]);
    const { reports } = await createListContentReports({ postgres })({
      view: 'open',
    });
    assert.deepStrictEqual(reports[0]?.passage, {
      after: '',
      before: 'here is',
      text: 'a typo',
    });
    assert.strictEqual(reports[1]?.passage, null);
    assert.ok(!('passageText' in (reports[0] ?? {})));
  });

  it('counts each view from the statuses', async () => {
    const { postgres } = fakePostgres([
      [],
      [
        { count: 3, status: 'new' },
        { count: 2, status: 'accepted' },
        { count: 4, status: 'fixed' },
        { count: 1, status: 'spam' },
        { count: 5, status: 'duplicate' },
      ],
    ]);
    const { counts } = await createListContentReports({ postgres })({
      view: 'all',
    });
    assert.deepStrictEqual(counts, { all: 15, closed: 6, fixed: 4, open: 5 });
  });

  it('says whether the report was there to change', async () => {
    const found = fakePostgres([[{ id: 'r1' }]]);
    const change = {
      id: '6f1c1a8e-3d64-4b8f-9a55-2f9c0b7d1e11',
      status: 'fixed' as const,
    };
    assert.strictEqual(
      await createSetContentReportStatus(found)(change, 'admin'),
      true,
    );
    assert.match(found.queries[0]?.text ?? '', /content_report_events/);
    // The status it already has: no change, nothing in the history.
    assert.match(found.queries[0]?.text ?? '', /previous\.status <> \?/);
    assert.match(found.queries[0]?.text ?? '', /WHERE status <> \?/);

    const missing = fakePostgres([[]]);
    assert.strictEqual(
      await createSetContentReportStatus(missing)(change, 'admin'),
      false,
    );
  });
});
