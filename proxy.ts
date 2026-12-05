/**
 * Instagram-style /@handle routing (Next.js 16 proxy — Node.js runtime).
 * Rewrites /@handle → /handle (app/[handle]) and /@handle/brief → /handle/brief.
 * Rejects bare /handle unless reserved. Public visibility checked here so draft/demo/unknown
 * get a hard HTTP 404 before the Cache Components shell streams (docs/API_ROUTES.md §1–2).
 * Demo routes: timing-safe token gate + X-Robots-Tag + Cache-Control (docs/DEMO_PAGES.md).
 *
 * DB failures fail closed as 404 (never 500) so missing migrate / transient Postgres
 * cannot leak stack traces or mark demo URLs as indexable soft-errors.
 */
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

import { getDb } from '@/src/db/client';
import { decidePublicRouting } from '@/src/modules/creators/public-routing';
import { isPublicCreatorHandle } from '@/src/modules/creators/public-visibility';
import { isValidDemoAccess } from '@/src/modules/demo/access';
import {
  parseDemoTokenCookie,
  serializeDemoTokenCookie,
} from '@/src/modules/demo/cookie';
import { demoResponseHeaders } from '@/src/modules/demo/headers';

function notFoundResponse(extraHeaders?: Record<string, string>): NextResponse {
  const response = new NextResponse('Not Found', {
    status: 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
  if (extraHeaders) {
    for (const [key, value] of Object.entries(extraHeaders)) {
      response.headers.set(key, value);
    }
  }
  return response;
}

function withDemoHeaders(response: NextResponse): NextResponse {
  const headers = demoResponseHeaders();
  for (const [key, value] of Object.entries(headers)) {
    response.headers.set(key, value);
  }
  return response;
}

function demoSlugFromPath(pathname: string): string | null {
  // /demo or /demo/ → no slug
  const match = pathname.match(/^\/demo\/([^/]+)\/?$/);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1] ?? '');
  } catch {
    return null;
  }
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const demoHeaders = demoResponseHeaders();

  // Demo/mockup pages: hard 404 on missing/invalid token so Cache Components cannot soft-200.
  if (pathname === '/demo' || pathname.startsWith('/demo/')) {
    const slug = demoSlugFromPath(pathname);
    if (!slug) {
      return notFoundResponse(demoHeaders);
    }

    const queryToken = request.nextUrl.searchParams.get('t');
    const cookieToken = parseDemoTokenCookie(request.headers.get('cookie'));
    if (!process.env.DATABASE_URL) {
      return notFoundResponse(demoHeaders);
    }

    try {
      // Prefer one-time ?t= — set httpOnly cookie and redirect to a clean URL
      // so the token does not linger in logs/history.
      if (queryToken && queryToken.trim().length > 0) {
        const allowed = await isValidDemoAccess(getDb(), slug, queryToken);
        if (!allowed) {
          return notFoundResponse(demoHeaders);
        }
        const clean = request.nextUrl.clone();
        clean.searchParams.delete('t');
        const response = withDemoHeaders(NextResponse.redirect(clean, 303));
        response.headers.append(
          'Set-Cookie',
          serializeDemoTokenCookie({
            slug,
            rawToken: queryToken,
            secure: request.nextUrl.protocol === 'https:',
          }),
        );
        return response;
      }

      const allowed = await isValidDemoAccess(getDb(), slug, cookieToken);
      if (!allowed) {
        return notFoundResponse(demoHeaders);
      }
    } catch {
      // Fail closed: treat DB/migrate errors as not found (no PII logged).
      return notFoundResponse(demoHeaders);
    }

    return withDemoHeaders(NextResponse.next());
  }

  const decision = decidePublicRouting(pathname);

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

    try {
      const isPublic = await isPublicCreatorHandle(getDb(), handle);
      if (!isPublic) {
        return notFoundResponse();
      }
    } catch {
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
