'use client';

import { usePathname } from 'next/navigation';
import { useActionState, useEffect } from 'react';

import { Button } from '@/components/ui/button';

import { signInPlatformAdmin, type AdminLoginFormState } from './admin-actions';

const initialState: AdminLoginFormState = { ok: false };

export function AdminLoginForm({
  disabled,
  nextPath,
}: {
  disabled: boolean;
  nextPath?: string;
}) {
  const pathname = usePathname();
  const [state, formAction, pending] = useActionState(signInPlatformAdmin, initialState);
  const resolvedNext =
    nextPath ??
    (pathname && pathname.startsWith('/admin') ? pathname : '/admin');

  useEffect(() => {
    if (!state.ok || !state.redirectTo) return;
    // Hard navigation so the session cookie is picked up and the /admin layout
    // remounts (soft same-URL redirect after Credentials left the login shell).
    window.location.assign(state.redirectTo);
  }, [state]);

  return (
    <form action={formAction} className="mt-6 space-y-4 text-left" data-testid="admin-login-form">
      <input type="hidden" name="next" value={resolvedNext} />
      <div>
        <label
          htmlFor="admin_email"
          className="block text-sm font-medium text-[var(--dd-color-ink)]"
        >
          Admin email
        </label>
        <input
          id="admin_email"
          name="admin_email"
          type="email"
          autoComplete="username"
          required
          disabled={disabled || pending}
          className="mt-1.5 w-full rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-2 text-[var(--dd-color-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dd-color-accent)] disabled:opacity-50"
          placeholder="you@example.com"
        />
      </div>
      <div>
        <label
          htmlFor="admin_password"
          className="block text-sm font-medium text-[var(--dd-color-ink)]"
        >
          Password
        </label>
        <input
          id="admin_password"
          name="admin_password"
          type="password"
          autoComplete="current-password"
          required
          disabled={disabled || pending}
          className="mt-1.5 w-full rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-2 text-[var(--dd-color-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dd-color-accent)] disabled:opacity-50"
        />
      </div>

      {!state.ok && state.message ? (
        <p
          role="alert"
          className="text-sm text-[var(--dd-color-ink-soft)]"
          data-testid="admin-login-error"
        >
          {state.message}
        </p>
      ) : null}

      <Button type="submit" className="w-full" disabled={disabled || pending || state.ok}>
        {pending || state.ok ? 'Signing in…' : 'Sign in as admin'}
      </Button>
    </form>
  );
}
