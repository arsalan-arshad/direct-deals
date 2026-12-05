'use client';

import { useActionState } from 'react';

import { Button } from '@/components/ui/button';

import { requestMagicLink, type LoginFormState } from './actions';

const initialState: LoginFormState = { ok: false };

export function LoginForm({ disabled }: { disabled: boolean }) {
  const [state, formAction, pending] = useActionState(requestMagicLink, initialState);

  return (
    <form action={formAction} className="mt-8 space-y-4 text-left">
      <div>
        <label htmlFor="email" className="block text-sm font-medium text-[var(--dd-color-ink)]">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          disabled={disabled || pending}
          className="mt-1.5 w-full rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-2 text-[var(--dd-color-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dd-color-accent)] disabled:opacity-50"
          placeholder="you@example.com"
        />
      </div>

      {state.message ? (
        <p
          role="alert"
          className="text-sm text-[var(--dd-color-ink-soft)]"
          data-testid="login-error"
        >
          {state.message}
        </p>
      ) : null}

      <Button type="submit" className="w-full" disabled={disabled || pending}>
        {pending ? 'Sending…' : 'Send magic link'}
      </Button>

      <p className="text-sm text-[var(--dd-color-muted)]">
        We&apos;ll email you a sign-in link.
      </p>
    </form>
  );
}
