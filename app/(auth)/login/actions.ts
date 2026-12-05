'use server';

import { AuthError } from 'next-auth';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { isAuthConfigured, signIn } from '@/src/server/auth';

export type LoginFormState = {
  ok: boolean;
  message?: string;
};

const emailSchema = z.string().trim().email().max(320);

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

  try {
    await signIn('resend', {
      email: parsed.data.toLowerCase(),
      redirectTo: '/dashboard',
      redirect: false,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      if (error.type === 'AccessDenied') {
        return {
          ok: false,
          message: 'This email is not invited to sign in yet.',
        };
      }
      return {
        ok: false,
        message: 'Could not send a sign-in link. Try again later.',
      };
    }
    throw error;
  }

  redirect('/verify');
}
