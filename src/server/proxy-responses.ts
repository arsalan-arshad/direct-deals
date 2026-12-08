/**
 * HTTP responses for Next.js 16 `proxy.ts`.
 * Prefer these over page-level redirect()/notFound() so Cache Components cannot soft-200.
 */
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

import { safeNext } from '@/src/server/post-login-path';

/**
 * True when the request path is encoded/protocol-relative nonsense that must
 * never soft-200 (e.g. `/%2F%2Fevil`, `/%5C%5Cevil`, `//evil`).
 *
 * Note: URL parsers often collapse `http://host//evil` pathname to `/evil`,
 * so we also inspect the raw path after the origin for a leading `//` hop and
 * return a terminal 404 (no same-origin 308). Encoded-slash checks apply to
 * the pathname only — never the query (e.g. `/login?next=%2Fonboarding`).
 */
export function isSuspiciousRequestPath(request: NextRequest): boolean {
  const pathname = request.nextUrl.pathname;
  let rawPath = pathname;
  try {
    const u = new URL(request.url);
    rawPath = u.pathname;
    // Path hop only: origin + `//…` (ignore `?next=//evil` in the query).
    const afterOrigin = request.url.slice(u.origin.length);
    const pathAndQuery = afterOrigin.split('?', 1)[0] ?? afterOrigin;
    if (pathAndQuery.startsWith('//') || /^\/{2,}/.test(pathAndQuery)) {
      return true;
    }
    // Encoded slash/backslash in the raw path segment before `?` / `#`.
    const rawPathSegment = pathAndQuery;
    if (/%2f/i.test(rawPathSegment) || /%5c/i.test(rawPathSegment)) return true;
  } catch {
    // keep pathname
  }

  if (pathname.startsWith('//') || pathname.includes('\\')) return true;
  if (rawPath.startsWith('//') || rawPath.includes('\\')) return true;
  // Encoded slash or backslash in the parsed pathname
  if (/%2f/i.test(rawPath) || /%5c/i.test(rawPath)) return true;

  for (const candidate of [pathname, rawPath]) {
    let decoded = candidate;
    try {
      for (let i = 0; i < 3; i++) {
        const once = decodeURIComponent(decoded);
        if (once === decoded) break;
        decoded = once;
      }
    } catch {
      return true;
    }
    if (decoded.startsWith('//') || decoded.includes('\\')) return true;
  }

  return false;
}

/**
 * Terminal styled 404 HTML (same copy as `app/not-found.tsx`).
 * A rewrite to `/_not-found` or a dynamic page can lose the middleware status
 * under Cache Components (soft-200) or overwrite demo Cache-Control with
 * s-maxage — returning the body here keeps a real HTTP 404 + headers.
 */
const STYLED_404_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <meta name="robots" content="noindex, nofollow"/>
  <title>Not found · Direct Deals</title>
  <style>
    :root {
      --dd-color-ink: #1f2a44;
      --dd-color-ink-soft: #3b4766;
      --dd-color-accent: #e8743b;
      --dd-color-paper: #f6f4ef;
      --dd-color-surface: #ffffff;
      --dd-color-border: #e3e0d8;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      font-family: "Source Sans 3", "Helvetica Neue", Arial, system-ui, sans-serif;
      background: var(--dd-color-paper);
      color: var(--dd-color-ink);
    }
    main {
      margin: 0 auto;
      width: 100%;
      max-width: 32rem;
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 4rem 1.5rem;
      text-align: center;
    }
    .eyebrow {
      margin: 0;
      font-size: 0.875rem;
      font-weight: 500;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--dd-color-accent);
    }
    h1 {
      margin: 0.5rem 0 0;
      font-family: Syne, "Helvetica Neue", Arial, system-ui, sans-serif;
      font-size: 1.875rem;
      font-weight: 700;
      letter-spacing: -0.02em;
    }
    p {
      margin: 0.75rem 0 0;
      color: var(--dd-color-ink-soft);
    }
    a {
      display: inline-block;
      margin-top: 2rem;
      padding: 0.625rem 1rem;
      border-radius: 0.5rem;
      background: var(--dd-color-ink);
      color: var(--dd-color-surface);
      text-decoration: none;
      font-weight: 500;
      font-size: 0.875rem;
    }
    a:hover { opacity: 0.92; }
  </style>
</head>
<body>
  <main>
    <p class="eyebrow">Direct Deals</p>
    <h1>Page not found</h1>
    <p>That page is not available, or the link is incorrect.</p>
    <a href="/">Back to home</a>
  </main>
</body>
</html>`;

export function styledNotFound(
  _request: NextRequest,
  extraHeaders?: Record<string, string>,
): NextResponse {
  const headers = new Headers({
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'private, no-store',
  });
  if (extraHeaders) {
    for (const [key, value] of Object.entries(extraHeaders)) {
      headers.set(key, value);
    }
  }
  return new NextResponse(STYLED_404_HTML, { status: 404, headers });
}

/**
 * 307 to `/login?next=…` with a same-origin relative path only.
 * Rejects `//`, absolute URLs, and anything not starting with `/`.
 */
export function redirectToLogin(request: NextRequest, nextPath: string): NextResponse {
  const safe = safeNext(nextPath) ?? '/dashboard';
  const login = request.nextUrl.clone();
  login.pathname = '/login';
  login.search = '';
  login.searchParams.set('next', safe);
  return NextResponse.redirect(login, 307);
}

/** 307 to an internal relative path (validated via {@link safeNext}). */
export function redirectInternal(request: NextRequest, pathname: string): NextResponse {
  const safe = safeNext(pathname);
  if (!safe) {
    return styledNotFound(request);
  }
  const target = request.nextUrl.clone();
  target.pathname = safe;
  target.search = '';
  return NextResponse.redirect(target, 307);
}

/**
 * Signed-in GET /login → real HTTP 307 (not a soft-200 page redirect).
 * Honour safe `?next=`; otherwise `/dashboard`.
 */
export function redirectSignedInFromLogin(request: NextRequest): NextResponse {
  const rawNext = request.nextUrl.searchParams.get('next');
  const targetPath = safeNext(rawNext) ?? '/dashboard';
  const target = request.nextUrl.clone();
  target.pathname = targetPath;
  target.search = '';
  return NextResponse.redirect(target, 307);
}
