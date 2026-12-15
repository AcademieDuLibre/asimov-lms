/**
 * A chapter image fitted to the screen (`features.imageStyle: 'fit'`), read
 * by the shared `ImageVideoRenderer` (courses, tutorials, conferences,
 * glossary, presentations); `'planb'` keeps Plan ₿ Academy's image, shown
 * at its own size.
 *
 * The image file is the image alone, in its own proportions; the screen
 * decides how it shows. On a phone (narrower than 640px) it takes
 * `PHONE_WIDTH` of the text width and its height follows. On a wider screen
 * it is at most the text column wide and 70% of the screen high, centred,
 * so a tall portrait never fills the screen. The caption stays below.
 */
import type { CSSProperties } from 'react';

/** The image's width on a phone, as a share of the text width. */
export const PHONE_WIDTH = '100%';

/** The figure: sets the phone width for the image inside. */
export const fitFigureStyle = {
  '--image-phone-width': PHONE_WIDTH,
} as CSSProperties;

/** The button that holds the image (and opens it, on a wide screen). */
export const FIT_BUTTON =
  'mx-auto flex justify-center p-0 bg-transparent border-0 cursor-zoom-in focus:outline-none md:pt-4 w-[var(--image-phone-width)] sm:w-auto sm:max-w-full';

/** The image itself. */
export const FIT_IMAGE =
  'rounded-lg w-full h-auto sm:w-auto sm:max-w-full sm:max-h-[70vh] object-contain';
