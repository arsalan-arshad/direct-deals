/**
 * Instagram-style /@handle routing (Next.js 16 proxy — Node.js runtime).
 * Rewrites /@handle → /handle (app/[handle]) and /@handle/brief → /handle/brief.
 * Rejects bare /handle unless reserved. Public visibility checked here so draft/demo/unknown
 * get a hard HTTP 404 before the Cache Components shell streams (docs/API_ROUTES.md §1–2).
 *
 * Auth gates for /dashboard, /onboarding, /admin, /login also live here so
 * redirect()/notFound() inside postponed pages cannot soft-200. In-page checks
 * remain as fallback only. Encoded / protocol-relative paths get a hard styled 404.
 *
 * Demo routes: timing-safe token gate + X-Robots-Tag + Cache-Control (docs/DEMO_PAGES.md).
 *
 * DB failures fail closed as 404 (never 500) so missing migrate / transient Postgres
 * cannot leak stack traces or mark demo URLs as indexable soft-errors.
 */
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

import { eq } from 'drizzle-orm';

import { getDb } from '@/src/db/client';
import { briefs } from '@/src/db/schema';
import {
  canViewCreatorBriefs,
  getBrandStatusByToken,
  getClarifyPageByToken,
} from '@/src/modules/briefs';
import { decidePublicRouting } from '@/src/modules/creators/public-routing';
import { getPublicCreatorRouteGate } from '@/src/modules/creators/public-visibility';
import { isValidDemoAccess } from '@/src/modules/demo/access';
import {
  parseDemoTokenCookie,
  serializeDemoTokenCookie,
} from '@/src/modules/demo/cookie';
import { demoResponseHeaders } from '@/src/modules/demo/headers';
import { getProxySession, proxyNeedsOnboarding } from '@/src/server/proxy-auth';
import {
  isSuspiciousRequestPath,
  redirectInternal,
  redirectSignedInFromLogin,
  redirectToLogin,
  styledNotFound,
} from '@/src/server/proxy-responses';

const DASHBOARD_BRIEF_ID_RE =
  /^\/dashboard\/briefs\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/?$/i;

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

function tokenFromPath(pathname: string, prefix: string): string | null {
  if (!pathname.startsWith(prefix)) return null;
  const raw = pathname.slice(prefix.length).replace(/\/$/, '');
  if (!raw || raw.includes('/')) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

async function gateDashboardBriefOwnership(
  request: NextRequest,
  pathname: string,
  session: Awaited<ReturnType<typeof getProxySession>>,
): Promise<NextResponse | null> {
  const match = pathname.match(DASHBOARD_BRIEF_ID_RE);
  if (!match) return null;

  // Missing/invalid session already handled by dashboard gate.
  if (!session?.roles || !process.env.DATABASE_URL) {
    return styledNotFound(request);
  }

  const briefId = match[1]!;
  try {
    const rows = await getDb()
      .select({ creatorId: briefs.creatorId })
      .from(briefs)
      .where(eq(briefs.id, briefId))
      .limit(1);
    const brief = rows[0];
    if (!brief || !canViewCreatorBriefs(session.roles, brief.creatorId)) {
      // Hard HTTP 404 — page-level notFound() soft-200s under Cache Components.
      return styledNotFound(request);
    }
  } catch {
    return styledNotFound(request);
  }
  return null;
}

async function gateDashboardAndOnboarding(
  request: NextRequest,
  pathname: string,
): Promise<NextResponse | null> {
  const isOnboarding = pathname === '/onboarding' || pathname.startsWith('/onboarding/');
  const isDashboard = pathname === '/dashboard' || pathname.startsWith('/dashboard/');
  if (!isOnboarding && !isDashboard) return null;

  const session = await getProxySession();
  if (!session) {
    return redirectToLogin(request, pathname);
  }

  const needsSetup = proxyNeedsOnboarding(session);
  if (isDashboard && needsSetup) {
    return redirectInternal(request, '/onboarding');
  }
  if (isOnboarding && !needsSetup) {
    return redirectInternal(request, '/dashboard');
  }

  if (isDashboard) {
    const briefGate = await gateDashboardBriefOwnership(request, pathname, session);
    if (briefGate) return briefGate;
  }

  return NextResponse.next();
}

async function gateLogin(request: NextRequest, pathname: string): Promise<NextResponse | null> {
  if (pathname !== '/login' && pathname !== '/login/') return null;

  const session = await getProxySession();
  if (!session) return NextResponse.next();

  // Real HTTP 307 — Cache Components must not soft-200 a page-level redirect().
  return redirectSignedInFromLogin(request);
}

async function gateAdmin(request: NextRequest, pathname: string): Promise<NextResponse | null> {
  if (pathname !== '/admin' && !pathname.startsWith('/admin/')) return null;

  // Exact /admin: unauthenticated visitors get the Credentials form (200).
  const isExactAdmin = pathname === '/admin' || pathname === '/admin/';
  const session = await getProxySession();

  if (isExactAdmin) {
    // Signed-in non-admin → hard styled 404 (no existence leak).
    if (session && !session.isPlatformAdmin) {
      return styledNotFound(request);
    }
    return NextResponse.next();
  }

  // /admin/* nested routes
  if (!session) {
    return redirectInternal(request, '/admin');
  }
  if (!session.isPlatformAdmin) {
    return styledNotFound(request);
  }
  return NextResponse.next();
}

async function gateTokenPages(
  request: NextRequest,
  pathname: string,
): Promise<NextResponse | null> {
  const statusToken = tokenFromPath(pathname, '/brief-status/');
  if (statusToken !== null) {
    if (!process.env.DATABASE_URL) return styledNotFound(request);
    try {
      const result = await getBrandStatusByToken(getDb(), statusToken);
      if (!result.ok) return styledNotFound(request);
    } catch {
      return styledNotFound(request);
    }
    return NextResponse.next();
  }

  const clarifyToken = tokenFromPath(pathname, '/clarify/');
  if (clarifyToken !== null) {
    if (!process.env.DATABASE_URL) return styledNotFound(request);
    try {
      const view = await getClarifyPageByToken(getDb(), clarifyToken);
      // invalid → hard 404; expired / already_answered still render a page
      if (!view.ok && view.code === 'invalid_token') {
        return styledNotFound(request);
      }
    } catch {
      return styledNotFound(request);
    }
    return NextResponse.next();
  }

  return null;
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const demoHeaders = demoResponseHeaders();

  // Encoded / odd paths (/%2F%2F…, /%5C%5C…, //…) → terminal styled 404.
  if (isSuspiciousRequestPath(request)) {
    return styledNotFound(request);
  }

  // Demo/mockup pages: hard styled 404 on missing/invalid token so Cache Components cannot soft-200.
  if (pathname === '/demo' || pathname.startsWith('/demo/')) {
    const slug = demoSlugFromPath(pathname);
    if (!slug) {
      return styledNotFound(request, demoHeaders);
    }

    const queryToken = request.nextUrl.searchParams.get('t');
    const cookieToken = parseDemoTokenCookie(request.headers.get('cookie'));
    if (!process.env.DATABASE_URL) {
      return styledNotFound(request, demoHeaders);
    }

    try {
      // Prefer one-time ?t= — set httpOnly cookie and redirect to a clean URL
      // so the token does not linger in logs/history.
      if (queryToken && queryToken.trim().length > 0) {
        const allowed = await isValidDemoAccess(getDb(), slug, queryToken);
        if (!allowed) {
          return styledNotFound(request, demoHeaders);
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
        return styledNotFound(request, demoHeaders);
      }
    } catch {
      // Fail closed: treat DB/migrate errors as not found (no PII logged).
      return styledNotFound(request, demoHeaders);
    }

    return withDemoHeaders(NextResponse.next());
  }

  const loginGate = await gateLogin(request, pathname);
  if (loginGate) return loginGate;

  const dashboardGate = await gateDashboardAndOnboarding(request, pathname);
  if (dashboardGate) return dashboardGate;

  const adminGate = await gateAdmin(request, pathname);
  if (adminGate) return adminGate;

  const tokenGate = await gateTokenPages(request, pathname);
  if (tokenGate) return tokenGate;

  const decision = decidePublicRouting(pathname);

  if (decision.action === 'not_found') {
    return styledNotFound(request);
  }

  if (decision.action === 'rewrite') {
    const parts = decision.pathname.split('/').filter(Boolean);
    const handle = parts[0];
    if (!handle) return styledNotFound(request);

    const wantsBrief = parts[1] === 'brief';

    // Without DATABASE_URL the page cannot render; fail closed on public creator URLs.
    if (!process.env.DATABASE_URL) {
      return styledNotFound(request);
    }

    try {
      const gate = await getPublicCreatorRouteGate(getDb(), handle);
      if (!gate.isPublic) {
        return styledNotFound(request);
      }
      if (wantsBrief && !gate.briefsEnabled) {
        return styledNotFound(request);
      }
    } catch {
      return styledNotFound(request);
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
     * Run on app paths including /login. Skip Next internals and real static
     * assets (ico/png/…); do NOT skip paths that merely contain a "." — e.g.
     * /%2F%2Fevil.example must still hit the styled-404 gate.
     */
    '/login',
    '/login/:path*',
    '/((?!_next/static|_next/image|favicon\\.ico|robots\\.txt|sitemap\\.xml|.*\\.(?:ico|png|jpg|jpeg|gif|svg|webp|css|js|map|txt|xml|woff2?|ttf|eot)$).*)',
  ],
};
