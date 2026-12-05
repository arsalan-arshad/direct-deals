import { NextResponse } from 'next/server';

/** Standard API error body (AGENTS.md / docs/API_ROUTES.md). */
export function jsonError(
  status: number,
  code: string,
  message: string,
): NextResponse<{ error: { code: string; message: string } }> {
  return NextResponse.json({ error: { code, message } }, { status });
}
