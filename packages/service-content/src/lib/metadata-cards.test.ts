/// <reference types="mocha" />

import assert from 'node:assert';

import type { Dependencies } from './dependencies.js';
import { createGetMetadata } from './metadata.js';

const GIACOMO = 'giacomo-zucco-dac3b166-31ef-41f3-bfef-6e9d3855c12c';
const professor = {
  name: 'Giacomo Zucco',
  shortBio: 'Bitcoin educator',
  path: 'professors/giacomo-zucco',
  lastCommit: 'abc',
  language: 'en',
};

/** A query's values, those of its nested fragments too. */
const values = (args: unknown[]): unknown[] =>
  args.flatMap((arg) =>
    arg && typeof arg === 'object' && 'args' in arg
      ? values((arg as { args: unknown[] }).args)
      : [arg],
  );

/** createGetMetadata over a database answering `rows`, one list per query. */
const setup = (
  rows: unknown[][] = [],
  site?: Parameters<typeof createGetMetadata>[1],
) => {
  const queries: unknown[][] = [];
  const postgres = {
    exec: (query: { args: unknown[] }) => {
      queries.push(values(query.args));
      return Promise.resolve(rows.shift() ?? []);
    },
  } as unknown as Dependencies['postgres'];
  return {
    getMetadata: createGetMetadata({ postgres } as Dependencies, site),
    queries,
  };
};

describe('createGetMetadata cards', () => {
  const DIPLOMA = ['en', 'course-diplomas', 'abc'];

  it('gives no card for a page without one, so the page keeps its own', async () => {
    const { getMetadata } = setup([], {
      name: 'My Academy',
      description: 'Bitcoin courses',
    });
    assert.strictEqual((await getMetadata(['fr'])).title, '');
    assert.strictEqual((await getMetadata(['fr', 'about'])).title, '');
  });

  it('names a card without a title of its own after the instance', async () => {
    const { getMetadata } = setup([], {
      name: 'My Academy',
      description: 'Bitcoin courses',
    });
    assert.deepStrictEqual(await getMetadata(DIPLOMA), {
      title: 'My Academy',
      description: 'Bitcoin courses',
      image: '/api/files/certificates/abc.png',
      lang: 'en',
    });
  });

  it('gives no sentence when the instance has none', async () => {
    const { getMetadata } = setup([], {
      name: 'My Academy',
      description: null,
    });
    const metadata = await getMetadata(DIPLOMA);
    assert.strictEqual(metadata.title, 'My Academy');
    assert.strictEqual(metadata.description, '');
  });

  it('is Plan ₿ Academy when the instance says nothing', async () => {
    const { getMetadata } = setup();
    const metadata = await getMetadata(DIPLOMA);
    assert.strictEqual(metadata.title, 'Plan ₿ Academy');
    assert.match(metadata.description, /Bitcoin educational layer/);
  });

  it("shows a teacher's name, short bio and picture", async () => {
    const { getMetadata, queries } = setup([[professor]]);
    assert.deepStrictEqual(await getMetadata(['fr', 'professor', GIACOMO]), {
      title: 'Giacomo Zucco',
      description: 'Bitcoin educator',
      image: '/cdn/professors/giacomo-zucco/assets/profile.webp?c=abc',
      lang: 'en',
    });
    assert.ok(queries[0].includes('dac3b166-31ef-41f3-bfef-6e9d3855c12c'));
    assert.ok(queries[0].includes('fr'));
  });

  it("takes a teacher's English bio when the page's language is missing", async () => {
    const spanish = { ...professor, shortBio: 'Educador', language: 'es' };
    const { getMetadata, queries } = setup([[], [spanish, professor]]);
    const metadata = await getMetadata(['fr', 'professor', GIACOMO]);
    assert.strictEqual(metadata.description, 'Bitcoin educator');
    assert.strictEqual(queries.length, 2);
    assert.ok(!queries[1].includes('fr'));
  });

  it("else any of the teacher's languages", async () => {
    const spanish = { ...professor, shortBio: 'Educador', language: 'es' };
    const { getMetadata } = setup([[], [spanish]]);
    const metadata = await getMetadata(['fr', 'professor', GIACOMO]);
    assert.strictEqual(metadata.description, 'Educador');
  });

  it("never puts the instance's sentence under a page's own title", async () => {
    const { getMetadata } = setup([[{ ...professor, shortBio: null }]], {
      name: 'My Academy',
      description: 'Bitcoin courses',
    });
    const metadata = await getMetadata(['fr', 'professor', GIACOMO]);
    assert.strictEqual(metadata.title, 'Giacomo Zucco');
    assert.strictEqual(metadata.description, '');
  });

  it('gives no card for an unknown teacher', async () => {
    const { getMetadata } = setup([[], []]);
    const metadata = await getMetadata(['fr', 'professor', GIACOMO]);
    assert.strictEqual(metadata.title, '');
  });
});
