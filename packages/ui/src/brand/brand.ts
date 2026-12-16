/**
 * The brand: the ONE module every visual identity slot is read from (logo,
 * its mark alone, tab icon and title, loading mark, progress marker, dialog corner).
 *
 * As written, it is Plan ₿ Academy. An app with its own brand replaces this
 * module at build time with its options; each slot it leaves out keeps the
 * Plan ₿ Academy value (academy: `apps/academy/brand.vite.ts`, from the
 * `identity` of `apps/academy/src/brands/<id>/config.ts`).
 */
import {
  bookCover,
  description,
  dialogCorner,
  favicon,
  loadingMark,
  logo,
  logoMark,
  progressMarker,
  siteName,
} from './planb.ts';
import type { Brand } from './types.ts';

export type { BookCover, Brand } from './types.ts';

export const brand: Brand = {
  siteName,
  description,
  logo,
  logoMark,
  favicon,
  loadingMark,
  progressMarker,
  dialogCorner,
  bookCover,
};
