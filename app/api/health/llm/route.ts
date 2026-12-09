import { NextResponse } from 'next/server';

import { getDb } from '@/src/db/client';
import { resolveAdminLlmConfigStatus } from '@/src/modules/admin';
import { createLlmClient } from '@/src/modules/gatekeeper';
import { jsonError } from '@/src/server/api-error';
import { requirePlatformAdmin } from '@/src/server/admin-auth';
import { getEnv } from '@/src/server/env';

/**
 * GET /api/health/llm — privileged LLM probe (API_ROUTES §7).
 * Auth: Authorization: Bearer $ADMIN_TOKEN **or** signed-in platform admin session.
 * Never leaks keys.
 */
export async function GET(request: Request) {
  const auth = await requirePlatformAdmin(request);
  if (!auth.ok) {
    return jsonError(
      auth.code === 'forbidden' ? 403 : 401,
      auth.code,
      auth.message,
    );
  }

  const env = getEnv();
  const db = process.env.DATABASE_URL ? getDb() : null;

  const status = await resolveAdminLlmConfigStatus({
    geminiApiKey: env.GEMINI_API_KEY,
    groqApiKey: env.GROQ_API_KEY,
    geminiModel: env.GEMINI_MODEL,
    groqModel: env.GROQ_MODEL,
    db,
  });

  if (!status.anyKeyPresent) {
    return NextResponse.json({
      ok: false,
      providers: status.providers,
      models: status.models,
      lastFailureAt: status.lastFailureAt,
      lastFailureSummary: status.lastFailureSummary,
      lastFailureSource: status.lastFailureSource,
      lastFailureResolved: status.lastFailureResolved,
      lastSuccessAt: status.lastSuccessAt,
      lastSuccessSummary: status.lastSuccessSummary,
      lastSuccessSource: status.lastSuccessSource,
      message: 'No LLM API keys configured',
    });
  }

  const client = createLlmClient({
    geminiApiKey: env.GEMINI_API_KEY,
    geminiModel: env.GEMINI_MODEL,
    groqApiKey: env.GROQ_API_KEY,
    groqModel: env.GROQ_MODEL,
    timeoutMs: Math.min(env.LLM_TIMEOUT_MS, 5000),
    // Health probes must not overwrite screening "last failure" in admin status.
    recordFailures: false,
  });

  const probe = await client.completeJson({
    system: 'Return JSON {"ok":true} only.',
    user: '{"task":"health_probe"}',
  });

  const refreshed = await resolveAdminLlmConfigStatus({
    geminiApiKey: env.GEMINI_API_KEY,
    groqApiKey: env.GROQ_API_KEY,
    geminiModel: env.GEMINI_MODEL,
    groqModel: env.GROQ_MODEL,
    db,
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
    lastFailureSource: refreshed.lastFailureSource,
    lastFailureResolved: refreshed.lastFailureResolved,
    lastSuccessAt: refreshed.lastSuccessAt,
    lastSuccessSummary: refreshed.lastSuccessSummary,
    lastSuccessSource: refreshed.lastSuccessSource,
    error: probe.ok ? null : probe.error,
    providerFailures: probe.ok ? null : (probe.providerFailures ?? null),
  });
}
