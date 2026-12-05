/**
 * Zod schemas for agency APIs (docs/API_ROUTES.md §6).
 */
import { z } from 'zod';

export const agencyMemberRoleSchema = z.enum(['admin', 'member']);

export const approvalModeSchema = z.enum(['creator', 'agency', 'either']);

export const agencyLinkStatusSchema = z.enum(['invited', 'active', 'ended']);

export const inviteAgencyMemberSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .max(320)
    .transform((v) => v.toLowerCase()),
  name: z.string().trim().max(120).optional().nullable(),
  role: agencyMemberRoleSchema.optional().default('member'),
});

export const inviteAgencyCreatorSchema = z.object({
  /** Public handle without leading @. */
  handle: z
    .string()
    .trim()
    .min(2)
    .max(30)
    .transform((v) => v.replace(/^@/, '').toLowerCase()),
  approvalMode: approvalModeSchema.optional().default('either'),
  agencyCanEdit: z.boolean().optional().default(true),
  showManagedByBadge: z.boolean().optional().default(true),
  /**
   * Platform admin only: set link `active` immediately (pilot creators without login).
   * Ignored for non-admins — link stays `invited` until the creator accepts.
   */
  activateImmediately: z.boolean().optional().default(false),
});

export const patchAgencyCreatorSchema = z
  .object({
    approvalMode: approvalModeSchema.optional(),
    agencyCanEdit: z.boolean().optional(),
    showManagedByBadge: z.boolean().optional(),
    /** Set to `active` (accept invite) or `ended` (leave / remove). */
    status: z.enum(['active', 'ended']).optional(),
  })
  .refine(
    (v) =>
      v.approvalMode !== undefined ||
      v.agencyCanEdit !== undefined ||
      v.showManagedByBadge !== undefined ||
      v.status !== undefined,
    { message: 'At least one field required' },
  );

export type InviteAgencyMemberInput = z.infer<typeof inviteAgencyMemberSchema>;
export type InviteAgencyCreatorInput = z.infer<typeof inviteAgencyCreatorSchema>;
export type PatchAgencyCreatorInput = z.infer<typeof patchAgencyCreatorSchema>;
