/// <reference types="mocha" />

import assert from 'node:assert';
import { resourceNav } from './resource-nav.ts';

const back = { href: '/resources/books', text: 'Books' };
const tabs = [
  { id: 'all', label: 'words.all', href: '/resources' },
  { id: 'books', label: 'resources.books.title', href: '/resources/books' },
];
const on = { resourceTabs: true };
const off = { resourceTabs: false };

describe("a resource page's navigation", () => {
  it('is the link back when the option is off, whatever the screen', () => {
    assert.deepStrictEqual(resourceNav(back, tabs, true, off), {
      backLink: back,
    });
    assert.deepStrictEqual(resourceNav(back, tabs, false, off), {
      backLink: back,
    });
  });

  it("is the resources' tabs on a desktop", () => {
    assert.deepStrictEqual(resourceNav(back, tabs, true, on), { tabs });
  });

  it('stays the link back on a phone', () => {
    assert.deepStrictEqual(resourceNav(back, tabs, false, on), {
      backLink: back,
    });
  });
});
