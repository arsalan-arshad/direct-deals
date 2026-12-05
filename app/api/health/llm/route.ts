import { NextResponse } from 'next/server';

import { createLlmClient } from '@/src/modules/gatekeeper';
import { jsonError } from '@/src/server/api-error';
import { getEnv } from '@/src/server/env';

/**
 * GET /api/health/llm — privileged LLM probe (API_ROUTES §7).
 * Requires Authorization: Bearer $ADMIN_TOKEN. Never leaks keys.
 */
export async function GET(request: Request) {
  const env = getEnv();
  const adminToken = env.ADMIN_TOKEN.trim();
  if (!adminToken) {
    return jsonError(401, 'unauthenticated', 'Admin token not configured.');
  }

  const header = request.headers.get('authorization') ?? '';
  const expected = `Bearer ${adminToken}`;
  if (header !== expected) {
    return jsonError(401, 'unauthenticated', 'Invalid admin token.');
  }

  const hasGemini = env.GEMINI_API_KEY.trim().length > 0;
  const hasGroq = env.GROQ_API_KEY.trim().length > 0;

  if (!hasGemini && !hasGroq) {
    return NextResponse.json({
      ok: false,
      providers: { gemini: 'absent', groq: 'absent' },
      message: 'No LLM API keys configured',
    });
  }

  const client = createLlmClient({
    geminiApiKey: env.GEMINI_API_KEY,
    geminiModel: env.GEMINI_MODEL,
    groqApiKey: env.GROQ_API_KEY,
    groqModel: env.GROQ_MODEL,
    timeoutMs: Math.min(env.LLM_TIMEOUT_MS, 5000),
  });

  const probe = await client.completeJson({
    system: 'Return JSON {"ok":true} only.',
    user: '{"task":"health_probe"}',
  });

  return NextResponse.json({
    ok: probe.ok,
    provider: probe.provider,
    model: probe.ok ? probe.model : probe.model,
    latencyMs: probe.latencyMs,
    providersConfigured: {
      gemini: hasGemini ? 'present' : 'absent',
      groq: hasGroq ? 'present' : 'absent',
    },
    error: probe.ok ? null : probe.error,
  });
}
