'use client';

import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useState, useSyncExternalStore } from 'react';

import { Button } from '@/components/ui/button';
import {
  formatLoginCountdown,
  LOGIN_MAGIC_LINK_COOLDOWN_MS,
  readLoginCooldownUntil,
  remainingCooldownMs,
  writeLoginCooldown,
} from '@/src/lib/login-cooldown';

import { requestMagicLink, type LoginFormState } from './actions';

const initialState: LoginFormState = { ok: false };

function subscribeCooldown(onStoreChange: () => void): () => void {
  const id = window.setInterval(onStoreChange, 250);
  const onStorage = () => onStoreChange();
  window.addEventListener('storage', onStorage);
  return () => {
    window.clearInterval(id);
    window.removeEventListener('storage', onStorage);
  };
}

function useCooldownRemaining(email: string): number {
  return useSyncExternalStore(
    subscribeCooldown,
    () => {
      if (!email.trim()) return 0;
      const until = readLoginCooldownUntil(email);
      return until == null ? 0 : remainingCooldownMs(until);
    },
    () => 0,
  );
}

export function LoginForm({
  disabled,
  nextPath,
}: {
  disabled: boolean;
  /** Safe same-origin path from `?next=` (already validated server-side). */
  nextPath?: string | null;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(requestMagicLink, initialState);
  const [email, setEmail] = useState('');
  const remainingMs = useCooldownRemaining(email);
  const coolingDown = remainingMs > 0;

  useEffect(() => {
    if (state.ok && state.email) {
      const until =
        Date.now() + (state.retryAfterMs && state.retryAfterMs > 0
          ? state.retryAfterMs
          : LOGIN_MAGIC_LINK_COOLDOWN_MS);
      writeLoginCooldown(state.email, until);
      router.push('/verify');
      return;
    }
    if (!state.ok && state.code === 'rate_limited' && state.email) {
      const until =
        Date.now() + (state.retryAfterMs && state.retryAfterMs > 0
          ? state.retryAfterMs
          : LOGIN_MAGIC_LINK_COOLDOWN_MS);
      writeLoginCooldown(state.email, until);
    }
  }, [state, router]);

  const submitDisabled = disabled || pending || coolingDown;
  const buttonLabel = pending
    ? 'Sending…'
    : coolingDown
      ? `Resend in ${formatLoginCountdown(remainingMs)}`
      : 'Send magic link';

  return (
    <form action={formAction} className="mt-8 space-y-4 text-left">
      {nextPath ? <input type="hidden" name="next" value={nextPath} /> : null}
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
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          disabled={disabled || pending}
          data-testid="magic-link-email"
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

      <Button
        type="submit"
        className="w-full"
        disabled={submitDisabled}
        data-testid="login-submit"
        aria-live="polite"
      >
        {buttonLabel}
      </Button>

      <p className="text-sm text-[var(--dd-color-muted)]">
        We&apos;ll email you a sign-in link.
      </p>
    </form>
  );
}
