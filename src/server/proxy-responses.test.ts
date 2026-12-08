import { describe, expect, it } from 'vitest';

import { NextRequest } from 'next/server';

import {
  isSuspiciousRequestPath,
  redirectSignedInFromLogin,
  redirectToLogin,
  styledNotFound,
} from './proxy-responses';

describe('proxy-responses', () => {
  it('styledNotFound returns HTTP 404 HTML with Page not found', async () => {
    const req = new NextRequest('http://localhost:3000/@nobody');
    const res = styledNotFound(req);
    expect(res.status).toBe(404);
    expect(res.headers.get('content-type')).toMatch(/text\/html/i);
    expect(res.headers.get('cache-control')).toMatch(/private/i);
    const body = await res.text();
    expect(body).toMatch(/Page not found/i);
    expect(body).toMatch(/noindex/);
    // Exactly one robots meta in the terminal HTML body
    expect(body.match(/name="robots"/gi)?.length ?? 0).toBe(1);
  });

  it('styledNotFound merges demo headers', () => {
    const req = new NextRequest('http://localhost:3000/demo/x');
    const res = styledNotFound(req, {
      'X-Robots-Tag': 'noindex, nofollow, noarchive',
      'Cache-Control': 'private, no-store',
    });
    expect(res.status).toBe(404);
    expect(res.headers.get('x-robots-tag')).toContain('noindex');
    expect(res.headers.get('cache-control')).toMatch(/private/i);
  });

  it('redirectToLogin uses 307 and a safe next path', () => {
    const req = new NextRequest('http://localhost:3000/onboarding');
    const res = redirectToLogin(req, '/onboarding');
    expect(res.status).toBe(307);
    const location = res.headers.get('location');
    expect(location).toContain('/login?');
    expect(location).toContain('next=%2Fonboarding');
  });

  it('redirectToLogin rejects protocol-relative next and falls back', () => {
    const req = new NextRequest('http://localhost:3000/dashboard');
    const res = redirectToLogin(req, '//evil.example');
    expect(res.status).toBe(307);
    const location = res.headers.get('location') ?? '';
    expect(location).toContain('next=%2Fdashboard');
    expect(location).not.toContain('evil');
  });

  it('redirectSignedInFromLogin honours safe next with 307', () => {
    const req = new NextRequest('http://localhost:3000/login?next=/dashboard/agency');
    const res = redirectSignedInFromLogin(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toMatch(/\/dashboard\/agency$/);
  });

  it('redirectSignedInFromLogin rejects evil next → /dashboard', () => {
    for (const next of ['//evil.example', 'https://evil.example']) {
      const req = new NextRequest(
        `http://localhost:3000/login?next=${encodeURIComponent(next)}`,
      );
      const res = redirectSignedInFromLogin(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toMatch(/\/dashboard\/?$/);
      expect(res.headers.get('location') ?? '').not.toContain('evil');
    }
  });

  it('isSuspiciousRequestPath catches encoded and protocol-relative paths', () => {
    expect(
      isSuspiciousRequestPath(new NextRequest('http://localhost:3000/%2F%2Fevil.example')),
    ).toBe(true);
    expect(
      isSuspiciousRequestPath(new NextRequest('http://localhost:3000/%5C%5Cevil.example')),
    ).toBe(true);
    expect(isSuspiciousRequestPath(new NextRequest('http://localhost:3000//evil.example'))).toBe(
      true,
    );
    expect(isSuspiciousRequestPath(new NextRequest('http://localhost:3000/dashboard'))).toBe(
      false,
    );
    expect(isSuspiciousRequestPath(new NextRequest('http://localhost:3000/@alexsample'))).toBe(
      false,
    );
  });

  it('treats raw //evil path hop as suspicious even if pathname collapses', () => {
    // Some URL parsers normalise pathname to /evil.example; still 404 directly.
    const req = new NextRequest('http://localhost:3000//evil.example/phish');
    expect(isSuspiciousRequestPath(req)).toBe(true);
  });

  it('does not treat safe next= query values as suspicious paths', () => {
    expect(
      isSuspiciousRequestPath(
        new NextRequest('http://localhost:3000/login?next=%2Fonboarding'),
      ),
    ).toBe(false);
    expect(
      isSuspiciousRequestPath(
        new NextRequest(
          `http://localhost:3000/login?next=${encodeURIComponent('//evil.example')}`,
        ),
      ),
    ).toBe(false);
  });
});
