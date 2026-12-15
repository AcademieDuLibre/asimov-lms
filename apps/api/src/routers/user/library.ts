import { libraryItemRefSchema, libraryItemSchema } from '@blms/schemas';
import {
  createGetLibrary,
  createGetLibraryIds,
  createRemoveLibraryItem,
  createSaveLibraryItem,
} from '@blms/service-user';
import type { LibraryItem, LibraryItemRef } from '@blms/types';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';

import { studentProcedure } from '#src/procedures/protected.js';
import { createTRPCRouter } from '#src/trpc/index.js';
import type { Parser } from '#src/trpc/types.js';

// A user's library: the courses, tutorials and resources kept for later.
// Served only when the `library` option is on (`LIBRARY`).
const libraryProcedure = studentProcedure.use(({ ctx, next }) => {
  if (!ctx.dependencies.config.library) {
    throw new TRPCError({ code: 'NOT_FOUND' });
  }
  return next();
});

export const userLibraryRouter = createTRPCRouter({
  ids: libraryProcedure
    .output<Parser<LibraryItemRef[]>>(libraryItemRefSchema.array())
    .query(({ ctx }) => createGetLibraryIds(ctx.dependencies)(ctx.user.uid)),
  list: libraryProcedure
    .input(z.object({ language: z.string().min(2).max(10) }))
    .output<Parser<LibraryItem[]>>(libraryItemSchema.array())
    .query(({ ctx, input }) =>
      createGetLibrary(ctx.dependencies)({
        language: input.language.toLowerCase(),
        uid: ctx.user.uid,
      }),
    ),
  remove: libraryProcedure
    .input(libraryItemRefSchema)
    .output<Parser<void>>(z.void())
    .mutation(({ ctx, input }) =>
      createRemoveLibraryItem(ctx.dependencies)({
        item: input,
        uid: ctx.user.uid,
      }),
    ),
  save: libraryProcedure
    .input(libraryItemRefSchema)
    .output<Parser<void>>(z.void())
    .mutation(({ ctx, input }) =>
      createSaveLibraryItem(ctx.dependencies)({
        item: input,
        uid: ctx.user.uid,
      }),
    ),
});
