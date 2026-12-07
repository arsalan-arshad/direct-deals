import { describe, expect, it } from 'vitest';

import { NextRequest } from 'next/server';

import { redirectToLogin, styledNotFound } from './proxy-responses';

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
});
