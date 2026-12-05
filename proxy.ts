/**
 * Instagram-style /@handle routing (Next.js 16 proxy — Node.js runtime).
 * Rewrites /@handle → /handle (app/[handle]) and /@handle/brief → /handle/brief.
 * Rejects bare /handle unless reserved. Public visibility checked here so draft/demo/unknown
 * get a hard HTTP 404 before the Cache Components shell streams (docs/API_ROUTES.md §1–2).
 */
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

import { getDb } from '@/src/db/client';
import { decidePublicRouting } from '@/src/modules/creators/public-routing';
import { isPublicCreatorHandle } from '@/src/modules/creators/public-visibility';

function notFoundResponse(): NextResponse {
  return new NextResponse('Not Found', {
    status: 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

export async function proxy(request: NextRequest) {
  const decision = decidePublicRouting(request.nextUrl.pathname);

  if (decision.action === 'not_found') {
    return notFoundResponse();
  }

  if (decision.action === 'rewrite') {
    const handle = decision.pathname.split('/').filter(Boolean)[0];
    if (!handle) return notFoundResponse();

    // Without DATABASE_URL the page cannot render; fail closed on public creator URLs.
    if (!process.env.DATABASE_URL) {
      return notFoundResponse();
    }

    const isPublic = await isPublicCreatorHandle(getDb(), handle);
    if (!isPublic) {
      return notFoundResponse();
    }

    const url = request.nextUrl.clone();
    url.pathname = decision.pathname;
    return NextResponse.rewrite(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Run on app paths; skip Next internals and files with an extension
     * (icons, images, robots.txt, etc.).
     */
    '/((?!_next/static|_next/image|.*\\..*).*)',
  ],
};
