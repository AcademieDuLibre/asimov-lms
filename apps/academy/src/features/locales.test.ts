/// <reference types="mocha" />

import assert from 'node:assert';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOCALES_DIR, readLocale } from './locales.fixture.ts';
import { localeTranslate, placeholders } from './text.ts';

const FEATURES_DIR = path.dirname(fileURLToPath(import.meta.url));

/** Every leaf of a locale object, as `a.b.c` → text. */
const leaves = (node: unknown, prefix = ''): Map<string, unknown> => {
  const out = new Map<string, unknown>();
  if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      const at = prefix ? `${prefix}.${key}` : key;
      if (value && typeof value === 'object') {
        for (const [k, v] of leaves(value, at)) out.set(k, v);
      } else {
        out.set(at, value);
      }
    }
  }
  return out;
};

const namespace = (lang: string) =>
  leaves(
    (readLocale(lang) as { features?: unknown } | null)?.features,
    'features',
  );

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) return sourceFiles(file);
    return /\.tsx?$/.test(name) && !/\.(test|fixture)\.ts$/.test(name)
      ? [file]
      : [];
  });

const interpolations = (text: unknown) =>
  [...String(text).matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).sort();

/** i18next's plural suffixes; each language uses its own set of them. */
const PLURAL = /_(zero|one|two|few|many|other)$/;

/**
 * The `en` key a key of another language translates: the same key, or, for a
 * plural form `en` lacks (`x_few`), `en`'s `x_other`.
 */
const sourceKey = (
  source: Map<string, unknown>,
  key: string,
): string | undefined => {
  if (source.has(key)) return key;
  const base = key.replace(PLURAL, '');
  if (base === key) return undefined;
  return source.has(`${base}_other`) ? `${base}_other` : undefined;
};

describe('feature locale keys', () => {
  const en = namespace('en');
  const fr = namespace('fr');

  it('en and fr hold the same keys under `features`, every one a text', () => {
    assert.ok(en.size > 0);
    assert.deepStrictEqual([...fr.keys()].sort(), [...en.keys()].sort());
    for (const [key, text] of [...en, ...fr]) {
      assert.ok(typeof text === 'string' && text !== '', key);
    }
  });

  it('en and fr fill in the same values', () => {
    for (const [key, text] of en) {
      assert.deepStrictEqual(
        interpolations(fr.get(key)),
        interpolations(text),
        key,
      );
    }
  });

  it('every key the features use exists in en and fr', () => {
    const used = new Set<string>();
    for (const file of sourceFiles(FEATURES_DIR)) {
      for (const m of readFileSync(file, 'utf8').matchAll(
        // `features.<feature>.<key>`
        /['"`](features\.[A-Za-z0-9]+\.[A-Za-z0-9.]+)['"`]/g,
      )) {
        used.add(m[1]);
      }
    }
    assert.ok(used.size > 0);
    const missing = [...used].filter((key) => !en.has(key) || !fr.has(key));
    assert.deepStrictEqual(missing, []);
  });

  it('another language translates the namespace key by key, cleanly', () => {
    // `en` is the source a translation tool (Weblate, as upstream uses)
    // reads; any other language may hold any part of it, the rest falls
    // back to English. The tool writes a key not yet translated as `''`,
    // which falls back too (`returnEmptyString: false`). Each key is one
    // `en` has, or a plural form of the language (`x_few` for `en`'s
    // `x_other`); each text that is not empty carries the same values, or,
    // for a plural form, any of `x_other`'s and the count (« {{count}}
    // Bericht » for `en`'s « One report »).
    const others = readdirSync(LOCALES_DIR)
      .filter((name) => name.endsWith('.json'))
      .map((name) => name.slice(0, -5))
      .filter((lang) => lang !== 'en' && lang !== 'fr');
    assert.ok(others.length > 0);
    for (const lang of others) {
      for (const [key, text] of namespace(lang)) {
        const source = sourceKey(en, key);
        assert.ok(source, `${lang}: ${key} is not in en`);
        assert.ok(typeof text === 'string', `${lang}: ${key}`);
        if (text === '') continue;
        const base = key.replace(PLURAL, '');
        if (base !== key && en.has(`${base}_other`)) {
          const allowed = new Set([
            ...interpolations(en.get(`${base}_other`)),
            'count',
          ]);
          for (const value of interpolations(text)) {
            assert.ok(allowed.has(value), `${lang}: ${key} fills {{${value}}}`);
          }
          continue;
        }
        assert.deepStrictEqual(
          interpolations(text),
          interpolations(en.get(source)),
          `${lang}: ${key}`,
        );
      }
    }
  });

  it('reads a plural form of another language as the en key', () => {
    const source = new Map([
      ['features.a.count_one', 'One'],
      ['features.a.count_other', '{{count}}'],
      ['features.a.title', 'Title'],
    ]);
    assert.strictEqual(
      sourceKey(source, 'features.a.title'),
      'features.a.title',
    );
    assert.strictEqual(
      sourceKey(source, 'features.a.count_one'),
      'features.a.count_one',
    );
    for (const suffix of ['zero', 'two', 'few', 'many']) {
      assert.strictEqual(
        sourceKey(source, `features.a.count_${suffix}`),
        'features.a.count_other',
      );
    }
    assert.strictEqual(sourceKey(source, 'features.a.title_few'), undefined);
    assert.strictEqual(sourceKey(source, 'features.a.other'), undefined);
  });
});

describe('localeTranslate', () => {
  const fr = { a: { b: 'Bonjour {{name}}', only: 'fr' } };
  const en = { a: { b: 'Hello {{name}}', c: 'English' } };
  const t = localeTranslate(fr, en);

  it('reads the language, then the fallback, then gives the key back', () => {
    assert.strictEqual(t('a.only'), 'fr');
    assert.strictEqual(t('a.c'), 'English');
    assert.strictEqual(t('a.missing'), 'a.missing');
  });

  it('fills values in as i18next does, or leaves placeholders', () => {
    assert.strictEqual(t('a.b', { name: 'Ada' }), 'Bonjour Ada');
    assert.strictEqual(placeholders(t, 'a.b', 'name'), 'Bonjour {name}');
  });
});
