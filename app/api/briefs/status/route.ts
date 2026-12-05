import { NextResponse } from 'next/server';

import { getDb } from '@/src/db/client';
import { briefStatusQuerySchema, getBrandStatusByToken } from '@/src/modules/briefs';
import { jsonError } from '@/src/server/api-error';

/**
 * GET /api/briefs/status?token=… — brand-safe status only (API_ROUTES §3).
 * DB failures fail closed as 503 (never 500).
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const parsed = briefStatusQuerySchema.safeParse({
    token: url.searchParams.get('token') ?? '',
  });
  if (!parsed.success) {
    return jsonError(404, 'invalid_token', 'Status link is invalid.');
  }

  if (!process.env.DATABASE_URL) {
    return jsonError(503, 'screening_unavailable', 'Database is not configured.');
  }

  let result;
  try {
    result = await getBrandStatusByToken(getDb(), parsed.data.token);
  } catch {
    return jsonError(503, 'screening_unavailable', 'Brief status check unavailable.');
  }
  if (!result.ok) {
    return jsonError(404, 'invalid_token', 'Status link is invalid.');
  }

  return NextResponse.json({
    creatorDisplayName: result.view.creatorDisplayName,
    submittedAt: result.view.submittedAt,
    status: result.view.status,
  });
}
