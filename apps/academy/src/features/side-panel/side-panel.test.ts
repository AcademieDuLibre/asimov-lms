/// <reference types="mocha" />

import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  initialChoice,
  PANEL_WIDTH,
  PLAN_TOOL,
  panelWidth,
  RAIL_WIDTH,
  readChoice,
  reservedWidth,
  STORAGE_KEY,
  WIDE_SCREEN,
  writeChoice,
} from './side-panel.ts';

const memory = () => {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => {
      items.set(key, value);
    },
  };
};

const broken = {
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('blocked');
  },
};

describe('side panel: the remembered choice', () => {
  it('keeps the choice between visits', () => {
    const storage = memory();
    assert.strictEqual(readChoice(storage), null);
    writeChoice({ open: true, tool: 'sources' }, storage);
    assert.deepStrictEqual(readChoice(storage), {
      open: true,
      tool: 'sources',
    });
  });

  it('reads nothing from a blocked, missing or garbled storage', () => {
    assert.strictEqual(readChoice(null), null);
    assert.strictEqual(readChoice(broken), null);
    writeChoice({ open: true, tool: 'plan' }, broken); // does not throw
    writeChoice({ open: true, tool: 'plan' }, null);
    for (const raw of [
      '{',
      'null',
      '[]',
      '{"open":1,"tool":"x"}',
      '{"open":true,"tool":""}',
    ]) {
      const storage = memory();
      storage.setItem(STORAGE_KEY, raw);
      assert.strictEqual(readChoice(storage), null, raw);
    }
  });
});

describe('side panel: the first state', () => {
  it('opens on the plan on a wide screen, closed below, without a choice', () => {
    assert.deepStrictEqual(initialChoice(null, WIDE_SCREEN), {
      open: true,
      tool: PLAN_TOOL,
    });
    assert.deepStrictEqual(initialChoice(null, 1280), {
      open: false,
      tool: PLAN_TOOL,
    });
  });

  it("follows the reader's choice", () => {
    assert.deepStrictEqual(
      initialChoice({ open: true, tool: 'sources' }, 1024),
      { open: true, tool: 'sources' },
    );
  });
});

describe('side panel: the room it takes', () => {
  it('keeps the grid: rail 88, panel 320, a gap of 8', () => {
    assert.strictEqual(reservedWidth(false, 1280), 96);
    assert.strictEqual(reservedWidth(true, 1280), 416);
    assert.strictEqual(
      reservedWidth(true, 1280) - reservedWidth(false, 1280),
      PANEL_WIDTH,
    );
    assert.strictEqual(RAIL_WIDTH, 88);
  });

  it('gives the panel 400 px from the wide grid on', () => {
    assert.strictEqual(panelWidth(1439), 320);
    assert.strictEqual(panelWidth(1440), 400);
    assert.strictEqual(reservedWidth(false, 1440), 96);
    assert.strictEqual(reservedWidth(true, 1440), 496);
  });
});

describe('side panel: every chapter of the course', () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const read = (file: string) => readFileSync(path.join(here, file), 'utf8');

  it('shows on the exam and conclusion chapters too, rail and pills', () => {
    // the panel never looks at the kind of chapter: its tools decide
    assert.doesNotMatch(
      read('chapter-side-panel.tsx'),
      /isCourseExam|isSingleTrialExam|isCourseConclusion|isCourseReview/,
    );
    const chapter = read(
      '../../routes/$lang/_course/courses/$courseSlug/_$courseSlug/$chapterSlug.tsx',
    );
    assert.match(
      chapter,
      /\{academy\.features\.sidePanel && \(\s*<ChapterToolPills chapter=\{chapter\} chapters=\{chapters\} \/>\s*\)\}/,
    );
    assert.match(
      chapter,
      /\{academy\.features\.sidePanel && \(\s*<ChapterSidePanel\s/,
    );
  });
});
