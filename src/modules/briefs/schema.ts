/**
 * Zod schemas for brand brief submit (API_ROUTES §3, SCREENS S4).
 * Domain module: no Next.js imports.
 */
import { z } from 'zod';

import { isBudgetRangeValue } from './budget-ranges';
import { normaliseHttpUrl } from './normalise';

const optionalUrl = z
  .string()
  .trim()
  .max(2000)
  .optional()
  .nullable()
  .transform((v) => {
    if (v === undefined || v === null || v === '') return null;
    return v;
  })
  .refine((v) => v === null || normaliseHttpUrl(v) !== null, {
    message: 'Must be a valid http(s) URL',
  });

const requiredUrl = z
  .string()
  .trim()
  .min(1, 'Required')
  .max(2000)
  .refine((v) => normaliseHttpUrl(v) !== null, {
    message: 'Must be a valid http(s) URL',
  });

const isoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .optional()
  .nullable()
  .transform((v) => (v === undefined || v === null || v === '' ? null : v));

export const briefSubmitSchema = z
  .object({
    creatorHandle: z
      .string()
      .trim()
      .min(1)
      .max(64),
    brandName: z.string().trim().min(1, 'Required').max(200),
    brandWebsiteUrl: requiredUrl,
    contactName: z.string().trim().min(1, 'Required').max(120),
    contactEmail: z
      .string()
      .trim()
      .min(1, 'Required')
      .max(320)
      .email('Enter a valid work email')
      .transform((v) => v.toLowerCase()),
    packageId: z.preprocess(
      (v) => (v === undefined || v === null || v === '' ? null : v),
      z.union([z.string().uuid(), z.null()]),
    ),
    campaignStart: isoDate,
    campaignEnd: isoDate,
    campaignFlexible: z.boolean().default(false),
    budgetRange: z
      .string()
      .trim()
      .min(1, 'Required')
      .refine((v) => isBudgetRangeValue(v), {
        message: 'Choose a budget range',
      }),
    productUrl: optionalUrl,
    message: z
      .string()
      .trim()
      .max(2000)
      .optional()
      .nullable()
      .transform((v) => (v === undefined || v === null || v === '' ? null : v)),
    consentShareContact: z.literal(true, {
      error: 'Consent is required',
    }),
    /** Honeypot — must be empty / absent. */
    company: z.string().optional().default(''),
  })
  .superRefine((data, ctx) => {
    if (data.campaignStart && data.campaignEnd && data.campaignStart > data.campaignEnd) {
      ctx.addIssue({
        code: 'custom',
        path: ['campaignEnd'],
        message: 'End date must be on or after start date',
      });
    }
  });

export type BriefSubmitInput = z.infer<typeof briefSubmitSchema>;

/** Brand-safe status API query. */
export const briefStatusQuerySchema = z.object({
  token: z.string().min(1).max(200),
});
