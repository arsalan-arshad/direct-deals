import type { NextRequest } from 'next/server';

import { handlers, isAuthConfigured } from '@/src/server/auth';
import { jsonError } from '@/src/server/api-error';

export async function GET(request: NextRequest) {
  if (!isAuthConfigured()) {
    return jsonError(
      503,
      'auth_not_configured',
      'Sign-in is not configured (AUTH_SECRET and DATABASE_URL required).',
    );
  }
  return handlers.GET(request);
}

export async function POST(request: NextRequest) {
  if (!isAuthConfigured()) {
    return jsonError(
      503,
      'auth_not_configured',
      'Sign-in is not configured (AUTH_SECRET and DATABASE_URL required).',
    );
  }
  return handlers.POST(request);
}
