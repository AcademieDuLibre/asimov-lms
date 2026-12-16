import {
  cn,
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@blms/ui';
import {
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import { TbX } from 'react-icons/tb';
import { useSmaller } from '#src/hooks/use-smaller.ts';
import {
  type BubbleEvent,
  type BubbleState,
  CLOSED_BUBBLE,
  hoverOpens,
  nextBubble,
} from './bubble-state.ts';

/** How long the pointer may leave the trigger for the bubble before it closes. */
const HOVER_GRACE_MS = 220;

/** What the bubble's trigger must spread on its button. */
export interface BubbleTriggerProps {
  onPointerEnter: (event: PointerEvent) => void;
  onPointerLeave: (event: PointerEvent) => void;
  onClick: (event: { preventDefault: () => void }) => void;
  'aria-expanded': boolean;
}

/**
 * A small card attached to a word or a mark of the text. With a mouse on
 * a wide window: pointing opens it (after `hoverDelay`), the pointer may
 * cross to the card and use its links, leaving closes it; a click opens it
 * at once and keeps it open until a click elsewhere or Escape. On a phone
 * (or any narrow window) only a tap or a click opens it, over a veil: a
 * sheet at the bottom (`phone: 'sheet'`) or a card in the middle
 * (`phone: 'center'`); the veil, Escape and the close button (when named)
 * close it. The gestures are `bubble-state.ts`.
 */
export const Bubble = ({
  title,
  phone,
  hoverDelay = 0,
  closeLabel,
  trigger,
  children,
}: {
  /** The card's name for screen readers. */
  title: string;
  phone: 'sheet' | 'center';
  hoverDelay?: number;
  /** On a phone, a close button with this name (the veil closes it too). */
  closeLabel?: string;
  trigger: (props: BubbleTriggerProps) => ReactElement;
  children: ReactNode;
}) => {
  const [state, setState] = useState<BubbleState>(CLOSED_BUBBLE);
  const { open } = state;
  const send = (event: BubbleEvent) =>
    setState((current) => nextBubble(current, event));
  const opening = useRef<number | undefined>(undefined);
  const closing = useRef<number | undefined>(undefined);
  const small = useSmaller('md');

  useEffect(
    () => () => {
      window.clearTimeout(opening.current);
      window.clearTimeout(closing.current);
    },
    [],
  );

  const hoverIn = (event: PointerEvent) => {
    if (!hoverOpens(event.pointerType, small)) return;
    window.clearTimeout(closing.current);
    if (open) return;
    window.clearTimeout(opening.current);
    opening.current = window.setTimeout(() => send('hoverOpen'), hoverDelay);
  };
  const hoverOut = (event: PointerEvent) => {
    if (!hoverOpens(event.pointerType, small)) return;
    window.clearTimeout(opening.current);
    window.clearTimeout(closing.current);
    closing.current = window.setTimeout(
      () => send('hoverClose'),
      HOVER_GRACE_MS,
    );
  };
  const triggerProps: BubbleTriggerProps = {
    onPointerEnter: hoverIn,
    onPointerLeave: hoverOut,
    onClick: (event) => {
      event.preventDefault();
      window.clearTimeout(opening.current);
      send('click');
    },
    'aria-expanded': open,
  };
  const onOpenChange = (next: boolean) => send(next ? 'open' : 'close');

  if (small) {
    return (
      <>
        {trigger(triggerProps)}
        <Dialog open={open} onOpenChange={onOpenChange}>
          <DialogContent
            showCloseButton={false}
            aria-describedby={undefined}
            className={cn(
              'flex flex-col gap-1.5 text-black dark:bg-neutral-900 dark:text-white',
              phone === 'sheet'
                ? 'top-auto bottom-0 left-0 right-0 my-0 w-full max-w-none translate-x-0 translate-y-0 rounded-t-2xl rounded-b-none px-4 pt-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom))]'
                : 'w-[calc(100vw-32px)] max-w-[400px] rounded-2xl px-5 py-4 pr-12',
            )}
          >
            <DialogTitle className="sr-only">{title}</DialogTitle>
            {closeLabel && (
              <DialogClose
                aria-label={closeLabel}
                className="absolute top-2.5 right-2.5 inline-flex size-8 items-center justify-center rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <TbX size={20} aria-hidden />
              </DialogClose>
            )}
            {children}
          </DialogContent>
        </Dialog>
      </>
    );
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>{trigger(triggerProps)}</PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={8}
        collisionPadding={16}
        aria-label={title}
        onOpenAutoFocus={(event) => event.preventDefault()}
        onPointerEnter={hoverIn}
        onPointerLeave={hoverOut}
        className="z-50 flex w-[min(402px,calc(100vw-32px))] flex-col gap-1.5 rounded-xl border border-neutral-200 bg-white px-[15px] py-[13px] text-black shadow-lg dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
      >
        {children}
      </PopoverContent>
    </Popover>
  );
};
