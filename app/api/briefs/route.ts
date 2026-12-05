import { NextResponse } from 'next/server';
import { z } from 'zod';

import { getDb } from '@/src/db/client';
import { getBriefEligibilityByHandle } from '@/src/modules/briefs';
import { jsonError } from '@/src/server/api-error';

/**
 * Phase 3: enforce demo / briefs-disabled rejection server-side.
 * Full brief create + screening lands in Phase 4 (prompts/04).
 */
const briefSubmitGateSchema = z.object({
  creatorHandle: z.string().min(1).max(64),
  company: z.string().optional(), // honeypot — must be empty when present
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, 'validation_error', 'Request body must be JSON.');
  }

  const parsed = briefSubmitGateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'validation_error', 'Invalid brief payload.');
  }

  // Honeypot: non-empty company field → pretend OK without creating (Phase 4 will formalise).
  if (parsed.data.company && parsed.data.company.trim().length > 0) {
    return NextResponse.json(
      { briefId: null, statusToken: null, message: 'Your brief is under review' },
      { status: 201 },
    );
  }

  if (!process.env.DATABASE_URL) {
    return jsonError(503, 'screening_unavailable', 'Database is not configured.');
  }

  let eligibility;
  try {
    eligibility = await getBriefEligibilityByHandle(getDb(), parsed.data.creatorHandle);
  } catch {
    return jsonError(503, 'screening_unavailable', 'Brief eligibility check unavailable.');
  }

  if (!eligibility.ok) {
    if (eligibility.code === 'creator_not_found') {
      return jsonError(404, 'not_found', 'Creator not found.');
    }
    return jsonError(
      403,
      'briefs_disabled',
      'This page does not accept briefs.',
    );
  }

  // Eligible creator: create path is Phase 4. Do not invent half-built inserts.
  return jsonError(
    400,
    'validation_error',
    'Brief submission is not available yet.',
  );
}
