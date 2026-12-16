import { useSyncExternalStore } from 'react';
import type { Passage, ReportKind } from './report.ts';

/**
 * What the report pieces share across the page: the chapter shown (set by
 * the chapter's text, read by the form), the open form with what the
 * reader has filled in, and the « select a passage » mode the form leaves
 * for a moment. One page shows one chapter.
 */

/** The chapter a report is about. */
export interface ReportTarget {
  courseId: string;
  chapterId: string;
  language: string;
  /** SHA-256 of the chapter's markdown: the version of the text reported. */
  contentHash?: string;
}

/** What the reader has filled in, kept while they select a passage. */
export interface ReportDraft {
  passage: Passage | null;
  kind: ReportKind | '';
  details: string;
  email: string;
}

export interface ReportState {
  target: ReportTarget | null;
  /** The form, open. */
  form: ReportDraft | null;
  /** The form, set aside while the reader selects a passage. */
  selecting: ReportDraft | null;
}

const EMPTY: ReportDraft = { passage: null, kind: '', details: '', email: '' };
const IDLE: ReportState = { target: null, form: null, selecting: null };

let state = IDLE;
const listeners = new Set<() => void>();

const set = (next: Partial<ReportState>) => {
  state = { ...state, ...next };
  for (const listener of listeners) listener();
};

export const reportStore = {
  get: (): ReportState => state,
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  /** The chapter shown, or null when it leaves. */
  setTarget: (target: ReportTarget | null) => set({ target }),
  /** Opens a new form, with the passage selected if any. */
  open: (passage: Passage | null) =>
    set({ form: { ...EMPTY, passage }, selecting: null }),
  /** Sets the form aside, as filled in, to select a passage. */
  selectPassage: (draft: ReportDraft) => set({ form: null, selecting: draft }),
  /** Back to the form set aside, with the passage selected, if any. */
  backToForm: (passage?: Passage | null) => {
    const draft = state.selecting ?? EMPTY;
    set({
      form: passage ? { ...draft, passage } : draft,
      selecting: null,
    });
  },
  close: () => set({ form: null, selecting: null }),
};

export const useReportState = (): ReportState =>
  useSyncExternalStore(reportStore.subscribe, reportStore.get, reportStore.get);
