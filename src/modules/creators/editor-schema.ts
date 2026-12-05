/**
 * Zod schemas for page editor APIs (docs/API_ROUTES.md §5).
 */
import { z } from 'zod';

export const PLATFORM_VALUES = [
  'instagram',
  'tiktok',
  'youtube',
  'facebook',
  'x',
  'other',
] as const;

export const platformSchema = z.enum(PLATFORM_VALUES);

export const packageDisplayModeSchema = z.enum([
  'starting_from',
  'request_quote',
]);

export const pageVisibilitySchema = z.enum([
  'draft',
  'pending_review',
  'demo_private',
  'live',
  'unlisted',
]);

/** Optional absolute http(s) URL or same-origin path starting with `/`. */
export const optionalUrlOrPathSchema = z
  .union([
    z.literal(''),
    z.null(),
    z
      .string()
      .max(2000)
      .refine(
        (v) =>
          v.startsWith('/') ||
          /^https?:\/\//i.test(v),
        'Must be an http(s) URL or a path starting with /',
      ),
  ])
  .optional()
  .transform((v) => {
    if (v === undefined) return undefined;
    if (v === null || v === '') return null;
    return v.trim();
  });

export const creatorProfilePatchSchema = z.object({
  displayName: z.string().trim().min(1).max(120).optional(),
  bio: z
    .union([z.string().max(4000), z.null()])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === null ? null : v.trim() || null)),
  photoUrl: optionalUrlOrPathSchema,
  bookMeFor: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  locationLabel: z
    .union([z.string().max(200), z.null()])
    .optional()
    .transform((v) =>
      v === undefined ? undefined : v === null ? null : v.trim() || null,
    ),
});

export type CreatorProfilePatch = z.infer<typeof creatorProfilePatchSchema>;

export const creatorStatInputSchema = z
  .object({
    platform: platformSchema,
    profileUrl: optionalUrlOrPathSchema,
    followerCount: z
      .union([z.number().int().nonnegative().max(1_000_000_000), z.null()])
      .optional(),
    /** Explicit "Not visible" / unconfirmed checkbox. */
    isVisible: z.boolean(),
    sourceNote: z
      .union([z.string().max(500), z.null()])
      .optional()
      .transform((v) =>
        v === undefined ? undefined : v === null ? null : v.trim() || null,
      ),
  })
  .superRefine((val, ctx) => {
    if (val.isVisible && (val.followerCount === null || val.followerCount === undefined)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Visible stats need a follower count, or mark as not visible.',
        path: ['followerCount'],
      });
    }
  });

export const creatorStatsPutSchema = z.object({
  stats: z.array(creatorStatInputSchema).max(PLATFORM_VALUES.length),
});

export type CreatorStatsPut = z.infer<typeof creatorStatsPutSchema>;

export const pastBrandInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  logoUrl: optionalUrlOrPathSchema,
  linkUrl: optionalUrlOrPathSchema,
  sortOrder: z.number().int().nonnegative().max(999).optional(),
});

export const pastBrandsPutSchema = z.object({
  pastBrands: z.array(pastBrandInputSchema).max(50),
});

export type PastBrandsPut = z.infer<typeof pastBrandsPutSchema>;

export const packageCreateSchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    description: z
      .union([z.string().max(2000), z.null()])
      .optional()
      .transform((v) =>
        v === undefined ? undefined : v === null ? null : v.trim() || null,
      ),
    displayMode: packageDisplayModeSchema.default('request_quote'),
    startingFromLabel: z
      .union([z.string().max(80), z.null()])
      .optional()
      .transform((v) =>
        v === undefined ? undefined : v === null ? null : v.trim() || null,
      ),
    /** Internal Gatekeeper floor only — never shown publicly. */
    budgetFloorMinor: z
      .union([z.number().int().nonnegative(), z.null()])
      .optional(),
    budgetFloorCurrency: z
      .union([z.string().length(3), z.null()])
      .optional()
      .transform((v) =>
        v === undefined ? undefined : v === null ? null : v.toUpperCase(),
      ),
    isActive: z.boolean().optional().default(true),
    sortOrder: z.number().int().nonnegative().max(999).optional(),
  })
  .superRefine((val, ctx) => {
    if (
      val.displayMode === 'starting_from' &&
      (!val.startingFromLabel || val.startingFromLabel.length === 0)
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'Starting-from packages need a display value.',
        path: ['startingFromLabel'],
      });
    }
  });

export type PackageCreateInput = z.infer<typeof packageCreateSchema>;

export const packagePatchSchema = z
  .object({
    title: z.string().trim().min(1).max(160).optional(),
    description: z
      .union([z.string().max(2000), z.null()])
      .optional()
      .transform((v) =>
        v === undefined ? undefined : v === null ? null : v.trim() || null,
      ),
    displayMode: packageDisplayModeSchema.optional(),
    startingFromLabel: z
      .union([z.string().max(80), z.null()])
      .optional()
      .transform((v) =>
        v === undefined ? undefined : v === null ? null : v.trim() || null,
      ),
    budgetFloorMinor: z
      .union([z.number().int().nonnegative(), z.null()])
      .optional(),
    budgetFloorCurrency: z
      .union([z.string().length(3), z.null()])
      .optional()
      .transform((v) =>
        v === undefined ? undefined : v === null ? null : v.toUpperCase(),
      ),
    isActive: z.boolean().optional(),
    sortOrder: z.number().int().nonnegative().max(999).optional(),
  })
  .superRefine((val, ctx) => {
    if (
      val.displayMode === 'starting_from' &&
      val.startingFromLabel !== undefined &&
      (val.startingFromLabel === null || val.startingFromLabel.length === 0)
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'Starting-from packages need a display value.',
        path: ['startingFromLabel'],
      });
    }
  });

export type PackagePatchInput = z.infer<typeof packagePatchSchema>;

export const noGoPutSchema = z.object({
  entries: z
    .array(
      z
        .object({
          categoryId: z.string().uuid().nullable().optional(),
          customLabel: z
            .union([z.string().trim().min(1).max(80), z.null()])
            .optional(),
          isPublic: z.boolean().default(true),
        })
        .superRefine((val, ctx) => {
          const hasCategory = Boolean(val.categoryId);
          const hasCustom = Boolean(val.customLabel && val.customLabel.trim());
          if (!hasCategory && !hasCustom) {
            ctx.addIssue({
              code: 'custom',
              message: 'Each no-go entry needs a category or custom label.',
            });
          }
        }),
    )
    .max(40),
});

export type NoGoPut = z.infer<typeof noGoPutSchema>;

export const creatorVisibilityPatchSchema = z
  .object({
    visibility: pageVisibilitySchema.optional(),
    briefsEnabled: z.boolean().optional(),
  })
  .refine((v) => v.visibility !== undefined || v.briefsEnabled !== undefined, {
    message: 'Provide visibility and/or briefsEnabled',
  });

export type CreatorVisibilityPatch = z.infer<typeof creatorVisibilityPatchSchema>;
