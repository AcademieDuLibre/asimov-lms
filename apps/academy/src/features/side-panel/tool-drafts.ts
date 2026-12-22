import { useCallback, useSyncExternalStore } from 'react';

/**
 * What a reader was typing in a tool of the side panel, kept above the
 * tools: one tool shows at a time, and closing the panel or choosing
 * another tool unmounts the one that was open. A tool keeps its unsaved
 * text here under a key of its own (the tool, then what the text is about:
 * a chapter, a course) and drops it once saved. In memory only: a draft
 * lasts the visit, and is never written to the browser's storage.
 */

const drafts = new Map<string, unknown>();
const listeners = new Set<() => void>();

const changed = () => {
  for (const listener of listeners) listener();
};

export const toolDrafts = {
  /** The draft kept under a key, or undefined. */
  get: <T>(key: string): T | undefined => drafts.get(key) as T | undefined,
  keep: <T>(key: string, draft: T): void => {
    drafts.set(key, draft);
    changed();
  },
  drop: (key: string): void => {
    if (drafts.delete(key)) changed();
  },
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

/**
 * A tool's draft, as a state: the draft kept under `key` (`empty` when
 * there is none; give a constant, not a new object), a function that keeps
 * a new one and a function that drops it. A new key reads that key's draft.
 */
export const useToolDraft = <T>(
  key: string,
  empty: T,
): readonly [T, (draft: T) => void, () => void] => {
  const read = useCallback(
    () => (drafts.has(key) ? (drafts.get(key) as T) : empty),
    [key, empty],
  );
  const draft = useSyncExternalStore(toolDrafts.subscribe, read, read);
  const keep = useCallback((next: T) => toolDrafts.keep(key, next), [key]);
  const drop = useCallback(() => toolDrafts.drop(key), [key]);
  return [draft, keep, drop];
};
