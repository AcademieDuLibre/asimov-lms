/// <reference types="mocha" />

import assert from 'node:assert';
import {
  type BubbleEvent,
  CLOSED_BUBBLE,
  hoverOpens,
  nextBubble,
} from './bubble-state.ts';

const run = (...events: BubbleEvent[]) =>
  events.reduce(nextBubble, CLOSED_BUBBLE);

describe('nextBubble', () => {
  it('a hover opens it and leaving closes it', () => {
    assert.deepStrictEqual(run('hoverOpen'), { open: true, byHover: true });
    assert.deepStrictEqual(run('hoverOpen', 'hoverClose'), CLOSED_BUBBLE);
  });

  it('a click on a bubble the mouse opened keeps it open', () => {
    assert.deepStrictEqual(run('hoverOpen', 'click'), {
      open: true,
      byHover: false,
    });
    assert.deepStrictEqual(run('hoverOpen', 'click', 'hoverClose'), {
      open: true,
      byHover: false,
    });
    assert.deepStrictEqual(run('hoverOpen', 'click', 'click'), CLOSED_BUBBLE);
  });

  it('a click opens and closes it; leaving does not close it', () => {
    assert.deepStrictEqual(run('click'), { open: true, byHover: false });
    assert.deepStrictEqual(run('click', 'hoverClose'), {
      open: true,
      byHover: false,
    });
    assert.deepStrictEqual(run('click', 'hoverOpen'), {
      open: true,
      byHover: false,
    });
    assert.deepStrictEqual(run('click', 'click'), CLOSED_BUBBLE);
  });

  it('its component may close it, whoever opened it', () => {
    assert.deepStrictEqual(run('hoverOpen', 'close'), CLOSED_BUBBLE);
    assert.deepStrictEqual(run('click', 'close'), CLOSED_BUBBLE);
    assert.deepStrictEqual(run('open'), { open: true, byHover: false });
  });
});

describe('hoverOpens', () => {
  it('only a mouse, and only where the bubble is a popover', () => {
    assert.strictEqual(hoverOpens('mouse', false), true);
    assert.strictEqual(hoverOpens('mouse', true), false);
    assert.strictEqual(hoverOpens('touch', false), false);
    assert.strictEqual(hoverOpens('pen', false), false);
  });
});
