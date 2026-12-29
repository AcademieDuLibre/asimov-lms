/// <reference types="mocha" />

import assert from 'node:assert';
import { toolDrafts } from './tool-drafts.ts';

describe('side panel: the drafts of its tools', () => {
  it('keeps a draft under its key, and drops it', () => {
    assert.strictEqual(toolDrafts.get('notes:ch-1'), undefined);
    toolDrafts.keep('notes:ch-1', 'half a sentence');
    toolDrafts.keep('notes:ch-2', 'another chapter');
    assert.strictEqual(toolDrafts.get('notes:ch-1'), 'half a sentence');
    assert.strictEqual(toolDrafts.get('notes:ch-2'), 'another chapter');
    toolDrafts.drop('notes:ch-1');
    assert.strictEqual(toolDrafts.get('notes:ch-1'), undefined);
    assert.strictEqual(toolDrafts.get('notes:ch-2'), 'another chapter');
    toolDrafts.drop('notes:ch-2');
  });

  it('tells its listeners of a draft kept or dropped, not of a drop of nothing', () => {
    let calls = 0;
    const stop = toolDrafts.subscribe(() => {
      calls += 1;
    });
    toolDrafts.keep('feedback:c-1', { general: 4 });
    toolDrafts.drop('feedback:c-1');
    toolDrafts.drop('feedback:c-1');
    stop();
    toolDrafts.keep('feedback:c-1', { general: 5 });
    toolDrafts.drop('feedback:c-1');
    assert.strictEqual(calls, 2);
  });
});
