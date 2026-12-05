/**
 * Zod schemas for self sign-up onboarding (creator / agency).
 * Domain module: no Next.js imports.
 */
import { z } from 'zod';

import { validateHandle } from '@/src/modules/creators/handles';
import { platformSchema } from '@/src/modules/creators/editor-schema';

export const onboardingRoleSchema = z.enum(['creator', 'agency']);

const optionalFollowerCount = z
  .union([z.number().int().nonnegative().max(1_000_000_000), z.null()])
  .optional()
  .transform((v) => (v === undefined ? undefined : v));

export const onboardingStatSchema = z.object({
  platform: platformSchema,
  profileUrl: z
    .union([z.string().url().max(2000), z.literal(''), z.null()])
    .optional()
    .transform((v) => {
      if (v === undefined) return undefined;
      if (v === null || v === '') return null;
      return v.trim();
    }),
  followerCount: optionalFollowerCount,
});

export const onboardingPackageSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z
    .union([z.string().max(2000), z.null()])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === null ? null : v.trim() || null)),
  displayMode: z.enum(['starting_from', 'request_quote']).optional().default('request_quote'),
  startingFromLabel: z
    .union([z.string().max(80), z.null()])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === null ? null : v.trim() || null)),
});

export const onboardingNoGoSchema = z.object({
  customLabel: z.string().trim().min(1).max(120),
  isPublic: z.boolean().optional().default(true),
});

export const createCreatorOnboardingSchema = z
  .object({
    handle: z
      .string()
      .trim()
      .min(2)
      .max(30)
      .transform((v) => v.replace(/^@/, '')),
    displayName: z.string().trim().min(1).max(120),
    bio: z
      .union([z.string().max(400), z.null()])
      .optional()
      .transform((v) => (v === undefined ? undefined : v === null ? null : v.trim() || null)),
    niche: z
      .union([z.string().max(80), z.null()])
      .optional()
      .transform((v) => (v === undefined ? undefined : v === null ? null : v.trim() || null)),
    bookMeFor: z.array(z.string().trim().min(1).max(80)).max(20).optional().default([]),
    locationLabel: z
      .union([z.string().max(200), z.null()])
      .optional()
      .transform((v) =>
        v === undefined ? undefined : v === null ? null : v.trim() || null,
      ),
    ownershipVerificationMethod: z.enum(['bio_code', 'profile_link']).default('bio_code'),
    ownershipProofUrl: z
      .union([z.string().url().max(2000), z.literal(''), z.null()])
      .optional()
      .transform((v) => {
        if (v === undefined) return undefined;
        if (v === null || v === '') return null;
        return v.trim();
      }),
    stats: z.array(onboardingStatSchema).max(6).optional().default([]),
    packages: z.array(onboardingPackageSchema).max(10).optional().default([]),
    noGoRules: z.array(onboardingNoGoSchema).max(20).optional().default([]),
  })
  .superRefine((val, ctx) => {
    const handle = validateHandle(val.handle);
    if (!handle.ok) {
      ctx.addIssue({
        code: 'custom',
        message: `Invalid handle: ${handle.error}`,
        path: ['handle'],
      });
      return;
    }
    // Mutate to normalised form for callers.
    (val as { handle: string }).handle = handle.handle;
    if (val.ownershipVerificationMethod === 'profile_link' && !val.ownershipProofUrl) {
      ctx.addIssue({
        code: 'custom',
        message: 'Provide a profile link for ownership verification.',
        path: ['ownershipProofUrl'],
      });
    }
  });

export const createAgencyOnboardingSchema = z.object({
  name: z.string().trim().min(1).max(120),
  websiteUrl: z
    .union([z.string().url().max(2000), z.literal(''), z.null()])
    .optional()
    .transform((v) => {
      if (v === undefined) return undefined;
      if (v === null || v === '') return null;
      return v.trim();
    }),
  /** Optional creator handles to invite onto the roster after agency creation. */
  inviteCreatorHandles: z
    .array(
      z
        .string()
        .trim()
        .min(2)
        .max(30)
        .transform((v) => v.replace(/^@/, '').toLowerCase()),
    )
    .max(20)
    .optional()
    .default([]),
});

export type CreateCreatorOnboardingInput = z.infer<typeof createCreatorOnboardingSchema>;
export type CreateAgencyOnboardingInput = z.infer<typeof createAgencyOnboardingSchema>;
