import { z } from 'zod';

/**
 * Zod validation for process.env (from .env.example).
 * Call getEnv() at runtime edges; do not import this module from client components.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  NEXT_PUBLIC_APP_URL: z.string().url().default('http://localhost:3000'),

  // Optional: empty disables client/server PostHog helpers.
  NEXT_PUBLIC_POSTHOG_KEY: z.string().optional().default(''),
  NEXT_PUBLIC_POSTHOG_HOST: z.string().optional().default('https://us.i.posthog.com'),

  DATABASE_URL: z.string().min(1).optional(),

  AUTH_SECRET: z.string().min(1).optional(),
  AUTH_URL: z.string().url().optional(),
  // Open self sign-up by default. Set AUTH_INVITE_ONLY=true to restore pilot invite gate.
  AUTH_INVITE_ONLY: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  // Prefer PLATFORM_ADMIN_EMAILS; ADMIN_EMAILS is accepted as an alias (merged).
  PLATFORM_ADMIN_EMAILS: z.string().optional().default(''),
  ADMIN_EMAILS: z.string().optional().default(''),
  /**
   * Shared password for platform-admin Credentials sign-in (Arsalan sets the value).
   * Empty → admin password form fails closed. Never invent or commit a real value.
   * Generate with: openssl rand -base64 32
   */
  PLATFORM_ADMIN_PASSWORD: z.string().optional().default(''),

  RESEND_API_KEY: z.string().optional().default(''),
  EMAIL_FROM: z.string().optional().default('Direct Deals <noreply@deals.arsalandev.studio>'),
  EMAIL_REPLY_TO: z.string().optional().default(''),
  RESEND_WEBHOOK_SECRET: z.string().optional().default(''),

  GEMINI_API_KEY: z.string().optional().default(''),
  /** gemini-2.0-flash retired 1 Jun 2026 — default gemini-3.5-flash-lite. */
  GEMINI_MODEL: z.string().optional().default('gemini-3.5-flash-lite'),
  GROQ_API_KEY: z.string().optional().default(''),
  /** llama-3.3-70b-versatile retired for free/dev 16 Aug 2026 — default openai/gpt-oss-120b. */
  GROQ_MODEL: z.string().optional().default('openai/gpt-oss-120b'),
  LLM_TIMEOUT_MS: z.coerce.number().int().positive().default(8000),
  GATEKEEPER_DAILY_LIMIT_PER_CREATOR: z.coerce.number().int().nonnegative().default(200),
  SCREENING_PROMPT_VERSION: z.string().default('dd-screen-2026-12-08-v2'),
  WEBSITE_CHECK_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),

  HASH_PEPPER: z.string().optional().default(''),
  ADMIN_TOKEN: z.string().optional().default(''),

  BRIEF_RATE_LIMIT_PER_IP_PER_HOUR: z.coerce.number().int().positive().default(5),
  /** Alias documented as BRIEF_RATE_LIMIT_PER_IP — same as per-hour IP limit. */
  BRIEF_RATE_LIMIT_PER_IP: z.coerce.number().int().positive().optional(),
  BRIEF_RATE_LIMIT_PER_EMAIL_PER_CREATOR_PER_DAY: z.coerce.number().int().positive().default(3),
  BRIEF_RATE_LIMIT_PER_CREATOR_PER_DAY: z.coerce.number().int().positive().default(20),
  LOGIN_RATE_LIMIT_PER_IP_PER_HOUR: z.coerce.number().int().positive().default(10),
  /** Magic-link resend cooldown (seconds). UI countdown matches this window (default 5 min). */
  LOGIN_MAGIC_LINK_COOLDOWN_SECONDS: z.coerce.number().int().positive().default(300),
  OUTBOUND_EMAIL_LIMIT_PER_RECIPIENT_PER_DAY: z.coerce.number().int().positive().default(30),

  /**
   * When true, LLM calls use paid/provider tiers that should not train on prompts.
   * TODO(Arsalan): confirm Gemini/Groq no-training terms before pilots; keep false until verified.
   */
  LLM_PROVIDER_PAID: z
    .string()
    .optional()
    .transform((v) => v === 'true'),

  CRON_SECRET: z.string().optional().default(''),

  STATS_STALE_AFTER_DAYS: z.coerce.number().int().positive().default(30),

  /**
   * Cloudflare R2 (S3-compatible) for profile photo uploads.
   * All empty → paste-URL fallback only (ADR-025 / ADR-042).
   */
  R2_ACCOUNT_ID: z.string().optional().default(''),
  R2_ACCESS_KEY_ID: z.string().optional().default(''),
  R2_SECRET_ACCESS_KEY: z.string().optional().default(''),
  R2_BUCKET: z.string().optional().default(''),
  R2_PUBLIC_BASE_URL: z.string().optional().default(''),
});

/** Effective per-IP brief limit (alias BRIEF_RATE_LIMIT_PER_IP wins when set). */
export function briefRateLimitPerIp(env: Env): number {
  return env.BRIEF_RATE_LIMIT_PER_IP ?? env.BRIEF_RATE_LIMIT_PER_IP_PER_HOUR;
}

export type Env = z.infer<typeof envSchema>;

let cached: Env | undefined;
let warnedMissingLlmKeys = false;

/** Warn once when both LLM keys are empty (screening will always needs_review). */
export function warnIfLlmKeysMissing(env: Env): void {
  if (warnedMissingLlmKeys) return;
  const gemini = env.GEMINI_API_KEY.trim().length > 0;
  const groq = env.GROQ_API_KEY.trim().length > 0;
  if (!gemini && !groq) {
    warnedMissingLlmKeys = true;
    console.warn(
      '[env] GEMINI_API_KEY and GROQ_API_KEY are both empty — Gatekeeper screening will be unavailable (needs_review).',
    );
  }
}

/** Test helper to reset memoised env. */
export function resetEnvCacheForTests(): void {
  cached = undefined;
  warnedMissingLlmKeys = false;
}

export function getEnv(): Env {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment: ${message}`);
  }
  cached = parsed.data;
  warnIfLlmKeysMissing(cached);
  return cached;
}
