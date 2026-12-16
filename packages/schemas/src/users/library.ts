import { z } from 'zod';

// A user's library: the courses, tutorials and resources kept for later
// (`user.library`).

export const libraryItemKinds = ['course', 'tutorial', 'resource'] as const;

// What a save or a removal names: a course by its id, a tutorial or a
// resource by its uuid.
export const libraryItemRefSchema = z
  .strictObject({
    kind: z.enum(libraryItemKinds),
    id: z.string().min(1).max(100),
  })
  .refine(
    (item) =>
      item.kind === 'course' || z.guid().safeParse(item.id).success,
    { message: 'A tutorial or a resource is named by its uuid', path: ['id'] },
  );

// A kept item, with what its card shows: its title in the asked language
// (else its original one), the name its address is made of, its picture
// (`<path>/assets/<image>`) and, for a resource, its category (books,
// podcasts…), for a tutorial, its category and subcategory.
export const libraryItemSchema = z.object({
  kind: z.enum(libraryItemKinds),
  id: z.string(),
  savedAt: z.date(),
  title: z.string(),
  urlName: z.string(),
  category: z.string().nullable(),
  subcategory: z.string().nullable(),
  path: z.string().nullable(),
  image: z.string().nullable(),
  lastCommit: z.string().nullable(),
});
