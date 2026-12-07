'use server';

import { AuthError } from 'next-auth';
import { headers } from 'next/headers';
import { z } from 'zod';

import {
  consumeRateLimit,
  hashWithPepper,
  loginEmailBucketKey,
  loginIpBucketKey,
} from '@/src/modules/briefs';
import { getDb } from '@/src/db/client';
import { LOGIN_MAGIC_LINK_COOLDOWN_MS } from '@/src/lib/login-cooldown';
import { isAuthConfigured, signIn } from '@/src/server/auth';
import { getEnv } from '@/src/server/env';
import { safeNext } from '@/src/server/post-login-path';
import { getRequestIp } from '@/src/server/request-ip';

export type LoginFormState = {
  ok: boolean;
  email?: string;
  code?: 'rate_limited' | 'validation_error' | 'auth_not_configured';
  message?: string;
  /** Remaining cooldown when rate-limited (or after a successful send for client sync). */
  retryAfterMs?: number;
};

const emailSchema = z.string().trim().email().max(320);

export async function requestMagicLink(
  _prev: LoginFormState,
  formData: FormData,
): Promise<LoginFormState> {
  if (!isAuthConfigured()) {
    return {
      ok: false,
      code: 'auth_not_configured',
      message: 'Sign-in is not configured on this environment.',
    };
  }

  const parsed = emailSchema.safeParse(formData.get('email'));
  if (!parsed.success) {
    return {
      ok: false,
      code: 'validation_error',
      message: 'Enter a valid email address.',
    };
  }

  const email = parsed.data.toLowerCase();

  if (process.env.DATABASE_URL) {
    try {
      const env = getEnv();
      const cooldownMs = Math.max(
        1,
        Math.floor(env.LOGIN_MAGIC_LINK_COOLDOWN_SECONDS * 1000),
      );
      const h = await headers();
      const fakeReq = new Request('http://localhost/login', {
        headers: h,
      });
      const rawIp = getRequestIp(fakeReq) ?? 'unknown';
      const ipHash = hashWithPepper(rawIp, env.HASH_PEPPER);
      const emailHash = hashWithPepper(email, env.HASH_PEPPER);
      const db = getDb();

      // Per-email 5-minute gate (matches UI countdown; clearing localStorage is not enough).
      const emailLimit = await consumeRateLimit(db, {
        bucketKey: loginEmailBucketKey(emailHash),
        limit: 1,
        windowMs: cooldownMs,
      });
      if (!emailLimit.ok) {
        return {
          ok: false,
          email,
          code: 'rate_limited',
          message: 'Please wait before requesting another sign-in link.',
          retryAfterMs: emailLimit.retryAfterMs || cooldownMs,
        };
      }

      // Hourly IP cap (LOGIN_RATE_LIMIT_PER_IP_PER_HOUR).
      const ipHourly = await consumeRateLimit(db, {
        bucketKey: loginIpBucketKey(ipHash),
        limit: env.LOGIN_RATE_LIMIT_PER_IP_PER_HOUR,
        windowMs: 60 * 60 * 1000,
      });
      if (!ipHourly.ok) {
        return {
          ok: false,
          email,
          code: 'rate_limited',
          message: 'Too many sign-in attempts. Try again later.',
          retryAfterMs: ipHourly.retryAfterMs,
        };
      }
    } catch {
      // Fail open on rate-limit infra errors so auth config issues stay visible.
    }
  }

  const redirectTo = safeNext(String(formData.get('next') ?? '')) ?? '/dashboard';

  try {
    await signIn('resend', {
      email,
      redirectTo,
      redirect: false,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      // AccessDenied (invite-only) and other auth failures: same neutral path.
      // Do not reveal whether the email is known.
      return {
        ok: true,
        email,
        retryAfterMs: LOGIN_MAGIC_LINK_COOLDOWN_MS,
      };
    }
    throw error;
  }

  return {
    ok: true,
    email,
    retryAfterMs: LOGIN_MAGIC_LINK_COOLDOWN_MS,
  };
}
