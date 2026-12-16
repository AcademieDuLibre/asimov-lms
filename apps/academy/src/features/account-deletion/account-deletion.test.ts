/// <reference types="mocha" />

import assert from 'node:assert';
import { confirmationMatches, deletionStore } from './account-deletion.ts';

describe('account deletion', () => {
  it('unlocks the button on the word of the language, whatever the case', () => {
    assert.ok(confirmationMatches('SUPPRIMER', 'SUPPRIMER'));
    assert.ok(confirmationMatches(' Supprimer ', 'SUPPRIMER'));
    assert.ok(confirmationMatches('delete', 'DELETE'));
  });

  it('keeps it locked on anything else', () => {
    assert.ok(!confirmationMatches('', 'SUPPRIMER'));
    assert.ok(!confirmationMatches('SUPPRIME', 'SUPPRIMER'));
    assert.ok(!confirmationMatches('DELETE', 'SUPPRIMER'));
    assert.ok(!confirmationMatches('', ''));
  });

  it('hands the server answer to the page shown next, through a reload', () => {
    const kept = new Map<string, string>();
    const saved = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
    Object.defineProperty(globalThis, 'sessionStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => kept.get(key) ?? null,
        setItem: (key: string, value: string) => kept.set(key, value),
      },
    });
    try {
      deletionStore.set({ contact: 'help@example.org' });
      assert.deepEqual(deletionStore.get(), { contact: 'help@example.org' });
    } finally {
      if (saved) {
        Object.defineProperty(globalThis, 'sessionStorage', saved);
      } else {
        Reflect.deleteProperty(globalThis, 'sessionStorage');
      }
    }
  });
});
