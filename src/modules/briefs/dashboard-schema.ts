/**
 * Zod schemas for dashboard brief APIs (docs/API_ROUTES.md §4).
 */
import { z } from 'zod';

export const DECLINE_REASON_CATEGORIES = [
  { value: 'not_a_fit', label: 'Not a fit right now' },
  { value: 'dates_unavailable', label: 'Dates unavailable' },
  { value: 'other', label: 'Other' },
] as const;

export const declineReasonCategorySchema = z.enum([
  'not_a_fit',
  'dates_unavailable',
  'other',
]);

export const briefDecisionSchema = z
  .object({
    decision: z.enum(['accepted', 'declined']),
    declineReasonCategory: declineReasonCategorySchema.optional(),
  })
  .superRefine((val, ctx) => {
    if (val.decision === 'declined' && val.declineReasonCategory === undefined) {
      // Optional per SCREENS — category is optional.
      return;
    }
    if (val.decision === 'accepted' && val.declineReasonCategory !== undefined) {
      ctx.addIssue({
        code: 'custom',
        message: 'declineReasonCategory is only valid when declining',
        path: ['declineReasonCategory'],
      });
    }
  });

export type BriefDecisionInput = z.infer<typeof briefDecisionSchema>;

export const briefNoteSchema = z.object({
  internalNote: z.string().max(4000),
});

export type BriefNoteInput = z.infer<typeof briefNoteSchema>;

export const briefsListQuerySchema = z.object({
  status: z.enum(['new', 'accepted', 'declined', 'all']).default('new'),
  creatorId: z.string().uuid().optional(),
  sort: z.enum(['newest', 'oldest', 'score_desc', 'score_asc']).default('newest'),
});

export type BriefsListQuery = z.infer<typeof briefsListQuerySchema>;
