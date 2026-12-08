import { NextResponse } from 'next/server';

import { createLlmClient, getLlmConfigStatus } from '@/src/modules/gatekeeper';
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

  const status = getLlmConfigStatus({
    geminiApiKey: env.GEMINI_API_KEY,
    groqApiKey: env.GROQ_API_KEY,
    geminiModel: env.GEMINI_MODEL,
    groqModel: env.GROQ_MODEL,
  });

  if (!status.anyKeyPresent) {
    return NextResponse.json({
      ok: false,
      providers: status.providers,
      models: status.models,
      lastFailureAt: status.lastFailureAt,
      lastFailureSummary: status.lastFailureSummary,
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

  const refreshed = getLlmConfigStatus({
    geminiApiKey: env.GEMINI_API_KEY,
    groqApiKey: env.GROQ_API_KEY,
    geminiModel: env.GEMINI_MODEL,
    groqModel: env.GROQ_MODEL,
  });

  return NextResponse.json({
    ok: probe.ok,
    provider: probe.provider,
    model: probe.ok ? probe.model : probe.model,
    latencyMs: probe.latencyMs,
    providers: refreshed.providers,
    providersConfigured: refreshed.providers,
    models: refreshed.models,
    lastFailureAt: refreshed.lastFailureAt,
    lastFailureSummary: refreshed.lastFailureSummary,
    error: probe.ok ? null : probe.error,
    providerFailures: probe.ok ? null : (probe.providerFailures ?? null),
  });
}
