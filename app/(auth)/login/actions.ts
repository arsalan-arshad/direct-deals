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
