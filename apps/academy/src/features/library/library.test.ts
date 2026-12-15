import assert from 'node:assert';
import type { LibraryItem } from '@blms/types';
import { filterItems, isKept, itemHref } from './library.ts';

// A stand-in for `formatNameForURL`
const urlName = (name: string) => name.toLowerCase().replaceAll(' ', '-');

const item = (over: Partial<LibraryItem>): LibraryItem => ({
  category: null,
  id: 'btc101',
  image: 'thumbnail.webp',
  kind: 'course',
  lastCommit: 'abc',
  path: 'courses/btc101',
  savedAt: new Date('2026-01-01'),
  subcategory: null,
  title: 'The Bitcoin Journey',
  urlName: 'The Bitcoin Journey',
  ...over,
});

describe('library', () => {
  it('knows what is kept, by kind and id', () => {
    const kept = [{ id: 'btc101', kind: 'course' as const }];
    assert.equal(isKept(kept, { id: 'btc101', kind: 'course' }), true);
    assert.equal(isKept(kept, { id: 'btc101', kind: 'resource' }), false);
    assert.equal(isKept(undefined, { id: 'btc101', kind: 'course' }), false);
  });

  it('filters by kind and keeps the order', () => {
    const items = [
      item({ id: 'a', kind: 'resource' }),
      item({ id: 'b' }),
      item({ id: 'c', kind: 'resource' }),
    ];
    assert.deepEqual(
      filterItems(items, 'resource').map((i) => i.id),
      ['a', 'c'],
    );
    assert.equal(filterItems(items, 'all').length, 3);
    assert.deepEqual(filterItems(items, 'tutorial'), []);
  });

  it('links each kind to its page', () => {
    assert.equal(
      itemHref(item({}), urlName),
      '/courses/the-bitcoin-journey-btc101',
    );
    assert.equal(
      itemHref(
        item({
          category: 'wallet',
          id: 'u1',
          kind: 'tutorial',
          subcategory: 'mobile',
          urlName: 'blue-wallet',
        }),
        urlName,
      ),
      '/tutorials/wallet/mobile/blue-wallet-u1',
    );
    assert.equal(
      itemHref(
        item({
          category: 'books',
          id: 'u2',
          kind: 'resource',
          urlName: 'Le Livre',
        }),
        urlName,
      ),
      '/resources/books/le-livre-u2',
    );
    assert.equal(itemHref(item({ kind: 'tutorial' }), urlName), null);
  });
});
