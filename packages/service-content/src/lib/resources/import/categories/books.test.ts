/// <reference types="mocha" />

import assert from 'node:assert';

import type { Dependencies } from '../../../dependencies.js';
import type { ChangedResource } from '../index.js';

import { createProcessChangedBook } from './books.js';

const file = (path: string, yaml: string, language?: string) => ({
  commit: 'abc',
  language,
  load: () => Promise.resolve(Buffer.from(yaml)),
  path,
  time: 1,
});

/** The queries a book's sync runs, with their values. */
const sync = async (translation: string) => {
  const queries: { text: string; values: unknown[] }[] = [];
  const transaction = (strings: readonly string[], ...values: unknown[]) => {
    queries.push({ text: strings.join('?'), values });
    return Promise.resolve([{ id: 'book-id', resourceId: 'book-id' }]);
  };
  const postgres = {
    begin: (run: (tx: unknown) => Promise<unknown>) => run(transaction),
  } as unknown as Dependencies['postgres'];

  const resource = {
    category: 'books',
    files: [
      file(
        'book.yml',
        'id: book-id\nauthor: A\nlevel: beginner\noriginal_language: en\n',
      ),
      file('fr.yml', translation, 'fr'),
    ],
    fullPath: 'resources/books/a-book',
    path: 'resources/books/a-book',
    type: 'resources',
  } as unknown as ChangedResource;

  const errors: string[] = [];
  await createProcessChangedBook({ postgres }, errors)(resource);
  return { errors, queries };
};

describe('createProcessChangedBook', () => {
  it("updates a translation's original flag on every sync", async () => {
    const { errors, queries } = await sync(
      'title: Un livre\ndescription: Texte\ncover: c.webp\noriginal: true\n',
    );
    assert.deepStrictEqual(errors, []);
    const localized = queries.find(({ text }) =>
      text.includes('INSERT INTO content.books_localized'),
    );
    assert.ok(localized);
    assert.match(localized.text, /original = EXCLUDED\.original/);
    assert.strictEqual(localized.values[2], true);
  });
});
