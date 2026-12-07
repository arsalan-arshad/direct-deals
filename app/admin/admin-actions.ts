'use server';

import { AuthError } from 'next-auth';
import { headers } from 'next/headers';
import { z } from 'zod';

import { getDb } from '@/src/db/client';
import {
  consumeRateLimit,
  hashWithPepper,
  loginIpBucketKey,
} from '@/src/modules/briefs';
import { resolveRolesForProductUser } from '@/src/modules/auth';
import {
  ADMIN_CREDENTIALS_PROVIDER_ID,
  auth,
  isAuthConfigured,
  signIn,
} from '@/src/server/auth';
import { getEnv } from '@/src/server/env';
import { postLoginPath, safeNext } from '@/src/server/post-login-path';
import { getRequestIp } from '@/src/server/request-ip';

export type AdminLoginFormState = {
  ok: boolean;
  message?: string;
  /** Same-origin path for a hard client navigation after Credentials success. */
  redirectTo?: string;
};

const credentialsSchema = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(1).max(200),
  next: z.string().optional(),
});

export async function signInPlatformAdmin(
  _prev: AdminLoginFormState,
  formData: FormData,
): Promise<AdminLoginFormState> {
  if (!isAuthConfigured()) {
    return {
      ok: false,
      message: 'Sign-in is not configured on this environment.',
    };
  }

  const env = getEnv();
  if (!env.PLATFORM_ADMIN_PASSWORD) {
    return {
      ok: false,
      message: 'Platform admin password sign-in is not configured.',
    };
  }

  const parsed = credentialsSchema.safeParse({
    email: formData.get('admin_email'),
    password: formData.get('admin_password'),
    next: formData.get('next') || undefined,
  });
  if (!parsed.success) {
    return { ok: false, message: 'Enter a valid email and password.' };
  }

  if (process.env.DATABASE_URL) {
    try {
      const h = await headers();
      const fakeReq = new Request('http://localhost/admin', { headers: h });
      const rawIp = getRequestIp(fakeReq) ?? 'unknown';
      const ipHash = hashWithPepper(rawIp, env.HASH_PEPPER);
      const ipHourly = await consumeRateLimit(getDb(), {
        bucketKey: loginIpBucketKey(ipHash),
        limit: env.LOGIN_RATE_LIMIT_PER_IP_PER_HOUR,
        windowMs: 60 * 60 * 1000,
      });
      if (!ipHourly.ok) {
        return {
          ok: false,
          message: 'Too many sign-in attempts. Try again later.',
        };
      }
    } catch {
      // Fail open on rate-limit infra errors.
    }
  }

  try {
    await signIn(ADMIN_CREDENTIALS_PROVIDER_ID, {
      email: parsed.data.email.toLowerCase(),
      password: parsed.data.password,
      redirect: false,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return { ok: false, message: 'Invalid email or password.' };
    }
    throw error;
  }

  const session = await auth();
  if (!session?.user?.id || !session.isPlatformAdmin) {
    return { ok: false, message: 'Invalid email or password.' };
  }

  let roles = null;
  if (session.productUserId) {
    roles = await resolveRolesForProductUser(getDb(), session.productUserId);
  }

  // Do not call next/navigation redirect() here: postLoginPath is often `/admin`
  // while the form already lives on `/admin`, so a soft same-URL redirect no-ops
  // and the login shell stays until a hard refresh. Return the path for a
  // full document navigation from the client instead.
  return {
    ok: true,
    redirectTo: postLoginPath({
      isPlatformAdmin: true,
      roles,
      next: safeNext(parsed.data.next),
    }),
  };
}
