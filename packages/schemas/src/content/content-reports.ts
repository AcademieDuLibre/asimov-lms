import { z } from 'zod';

// A reader's report of an error on a page, often a chapter (`content.contentReports`).

export const contentReportKinds = [
  'typo',
  'wrong',
  'unclear',
  'translation',
  'link',
  'bug',
  'other',
] as const;

export const contentReportStatuses = [
  'new',
  'triaged',
  'accepted',
  'fixed',
  'duplicate',
  'rejected',
  'spam',
] as const;

export const contentReportDevices = ['mobile', 'desktop'] as const;

// The selected passage, with a little text around it to find it again.
export const contentReportPassageSchema = z.strictObject({
  text: z.string().min(1).max(1000),
  before: z.string().max(200),
  after: z.string().max(200),
});

// A proof-of-work challenge in the ALTCHA format.
export const contentReportChallengeSchema = z.object({
  algorithm: z.literal('SHA-256'),
  challenge: z.string(),
  salt: z.string(),
  signature: z.string(),
  maxnumber: z.number().int(),
});

// The solved challenge, as the ALTCHA widget sends it back.
export const contentReportProofSchema = z.strictObject({
  algorithm: z.literal('SHA-256'),
  challenge: z.string().max(128),
  number: z.number().int().min(0).max(10_000_000),
  salt: z.string().max(128),
  signature: z.string().max(128),
  took: z.number().optional(),
});

export const createContentReportInputSchema = z.strictObject({
  // The page the reader was on (path of the URL); on a chapter, its ids too.
  // A path on this site: not `//host` nor `/\host`, which lead elsewhere.
  page: z.string().min(1).max(512).regex(/^\/(?![/\\])/),
  courseId: z.string().min(1).max(64).optional(),
  chapterId: z.string().min(1).max(64).optional(),
  language: z.string().min(1).max(10),
  kind: z.enum(contentReportKinds),
  passage: contentReportPassageSchema.optional(),
  details: z.string().max(2000).optional(),
  email: z.email().max(254).optional(),
  contentHash: z.string().max(128).optional(),
  device: z.enum(contentReportDevices),
  // Honeypot: a field people never see. Filled in means a bot.
  website: z.string().max(256).optional(),
  proof: contentReportProofSchema.optional(),
});

export const createContentReportOutputSchema = z.object({
  id: z.string(),
});

// The review side, for admins: the reports by view, and a change of status.

// Open = new, triaged, accepted; closed = duplicate, rejected, spam.
export const contentReportViews = ['open', 'fixed', 'closed', 'all'] as const;

export const listContentReportsInputSchema = z.strictObject({
  view: z.enum(contentReportViews),
});

export const contentReportRowSchema = z.object({
  id: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
  status: z.enum(contentReportStatuses),
  page: z.string(),
  courseId: z.string().nullable(),
  chapterId: z.string().nullable(),
  courseName: z.string().nullable(),
  chapterTitle: z.string().nullable(),
  language: z.string(),
  kind: z.enum(contentReportKinds),
  passage: contentReportPassageSchema.nullable(),
  details: z.string().nullable(),
  email: z.string().nullable(),
  device: z.enum(contentReportDevices),
  count: z.number().int(),
});

export const listContentReportsOutputSchema = z.object({
  reports: z.array(contentReportRowSchema),
  // How many reports each view holds.
  counts: z.object({
    open: z.number().int(),
    fixed: z.number().int(),
    closed: z.number().int(),
    all: z.number().int(),
  }),
});

export const setContentReportStatusInputSchema = z.strictObject({
  id: z.uuid(),
  status: z.enum(contentReportStatuses),
  note: z.string().max(2000).optional(),
});
