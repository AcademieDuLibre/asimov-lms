/**
 * The side panel of a chapter (option `sidePanel`): a rail of icons on the
 * right of the chapter page, and beside the text the panel of the tool
 * chosen, one at a time. The first tool is the course plan; the others are
 * the registry's chapter tools (`Feature.tool`), so a feature adds one by
 * its entry. On a phone each tool is a pill above the chapter that opens it
 * over the page. Off, the chapter page keeps upstream's right column.
 *
 * Pure functions, no browser: the remembered choice and the layout rules.
 */

/** The panel's own tool, always first: the course plan. */
export const PLAN_TOOL = 'plan';

/** What the reader chose: the panel open or not, and its tool. */
export interface PanelChoice {
  open: boolean;
  tool: string;
}

/** The localStorage key of the choice, one for every course. */
export const STORAGE_KEY = 'blms.sidePanel';

/**
 * From this width the panel opens beside the text with the left menu as
 * the reader left it (menu 240, text, panel 400, rail 88); under it, the
 * panel keeps the design's 320 px and opening it folds the left menu so
 * the text keeps a readable width.
 */
export const WIDE_SCREEN = 1440;

/** The panel's width beside the text, under the wide grid. */
export const PANEL_WIDTH = 320;

/**
 * The panel's width from the wide grid on: the text has room to spare
 * there, and the tools that hold text (notes, feedback, report) read better.
 */
export const PANEL_WIDTH_WIDE = 400;

/** The panel's width in a window of this width. */
export const panelWidth = (windowWidth: number): number =>
  windowWidth >= WIDE_SCREEN ? PANEL_WIDTH_WIDE : PANEL_WIDTH;

/** The rail's width. */
export const RAIL_WIDTH = 88;

/** The space between the page's frame and the panel or the rail. */
export const GAP = 8;

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** The browser's localStorage, or null where it is blocked or missing. */
const browserStorage = (): KeyValueStorage | null => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

/** The choice kept from an earlier visit, or null (none, unreadable). */
export const readChoice = (
  storage: KeyValueStorage | null = browserStorage(),
): PanelChoice | null => {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<PanelChoice> | null;
    return value &&
      typeof value.open === 'boolean' &&
      typeof value.tool === 'string' &&
      value.tool !== ''
      ? { open: value.open, tool: value.tool }
      : null;
  } catch {
    return null;
  }
};

/** Keeps the choice for the next visit; nothing when storage is blocked. */
export const writeChoice = (
  choice: PanelChoice,
  storage: KeyValueStorage | null = browserStorage(),
): void => {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(choice));
  } catch {
    // private window, full or blocked storage: the choice lasts the visit
  }
};

/**
 * The panel as a chapter page opens: the reader's choice (a tool this
 * chapter lacks shows the plan). Without a choice, open on the plan on a
 * wide screen, where upstream shows it beside the text, closed otherwise.
 */
export const initialChoice = (
  kept: PanelChoice | null,
  width: number,
): PanelChoice => kept ?? { open: width >= WIDE_SCREEN, tool: PLAN_TOOL };

/**
 * The room the page's frame gives up on its right for the rail and, open,
 * the panel: they stand beside it, never over it.
 */
export const reservedWidth = (open: boolean, windowWidth: number): number =>
  RAIL_WIDTH + GAP + (open ? panelWidth(windowWidth) : 0);
