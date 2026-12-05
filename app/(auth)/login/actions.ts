'use server';

import { AuthError } from 'next-auth';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { consumeRateLimit, hashWithPepper, loginIpBucketKey } from '@/src/modules/briefs';
import { getDb } from '@/src/db/client';
import { isAuthConfigured, signIn } from '@/src/server/auth';
import { getEnv } from '@/src/server/env';
import { getRequestIp } from '@/src/server/request-ip';

export type LoginFormState = {
  ok: boolean;
  message?: string;
};

const emailSchema = z.string().trim().email().max(320);

/** Neutral copy — never reveal whether an email is registered (no enumeration). */
export const MAGIC_LINK_NEUTRAL_MESSAGE =
  'If this email can sign in, we sent a link.';

export async function requestMagicLink(
  _prev: LoginFormState,
  formData: FormData,
): Promise<LoginFormState> {
  if (!isAuthConfigured()) {
    return {
      ok: false,
      message: 'Sign-in is not configured on this environment.',
    };
  }

  const parsed = emailSchema.safeParse(formData.get('email'));
  if (!parsed.success) {
    return { ok: false, message: 'Enter a valid email address.' };
  }

  if (process.env.DATABASE_URL) {
    try {
      const env = getEnv();
      const h = await headers();
      const fakeReq = new Request('http://localhost/login', {
        headers: h,
      });
      const rawIp = getRequestIp(fakeReq) ?? 'unknown';
      const ipHash = hashWithPepper(rawIp, env.HASH_PEPPER);
      const limit = await consumeRateLimit(getDb(), {
        bucketKey: loginIpBucketKey(ipHash),
        limit: env.LOGIN_RATE_LIMIT_PER_IP_PER_HOUR,
        windowMs: 60 * 60 * 1000,
      });
      if (!limit.ok) {
        return {
          ok: false,
          message: 'Too many sign-in attempts. Try again later.',
        };
      }
    } catch {
      // Fail open on rate-limit infra errors so auth config issues stay visible.
    }
  }

  try {
    await signIn('resend', {
      email: parsed.data.toLowerCase(),
      redirectTo: '/dashboard',
      redirect: false,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      // AccessDenied (invite-only) and other auth failures: same neutral path.
      // Do not reveal whether the email is known.
      redirect('/verify');
    }
    throw error;
  }

  redirect('/verify');
}
