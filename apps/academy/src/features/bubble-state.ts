/**
 * The gestures of the shared bubble (`bubble.tsx`), as plain transitions
 * so they can be tested without a page.
 */

/** Open or not, and whether the mouse opened it (then leaving closes it). */
export interface BubbleState {
  open: boolean;
  byHover: boolean;
}

export const CLOSED_BUBBLE: BubbleState = { open: false, byHover: false };

/**
 * `hoverOpen`: the mouse rested on the trigger; `hoverClose`: it left the
 * trigger and the card; `click`: the trigger was clicked or tapped;
 * `open` / `close`: the card's own component asked (a click elsewhere,
 * the veil, Escape, the close button).
 */
export type BubbleEvent =
  | 'hoverOpen'
  | 'hoverClose'
  | 'click'
  | 'open'
  | 'close';

export const nextBubble = (
  state: BubbleState,
  event: BubbleEvent,
): BubbleState => {
  switch (event) {
    case 'hoverOpen':
      return state.open ? state : { open: true, byHover: true };
    case 'hoverClose':
      return state.byHover ? CLOSED_BUBBLE : state;
    case 'click':
      // a click on a bubble the mouse opened keeps it open
      return state.open && state.byHover
        ? { open: true, byHover: false }
        : { open: !state.open, byHover: false };
    case 'open':
      return { open: true, byHover: false };
    case 'close':
      return CLOSED_BUBBLE;
  }
};

/**
 * Whether pointing opens the bubble: with a mouse, and only where it is a
 * popover. On a narrow window it is a modal card whose veil would take the
 * pointer from the trigger and close it again; there a click opens it.
 */
export const hoverOpens = (
  pointerType: string,
  small: boolean | null,
): boolean => pointerType === 'mouse' && !small;
