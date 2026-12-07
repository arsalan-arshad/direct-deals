'use client';

import { useActionState, useEffect, useSyncExternalStore } from 'react';

import { Button } from '@/components/ui/button';
import {
  formatLoginCountdown,
  LOGIN_MAGIC_LINK_COOLDOWN_MS,
  readLastLoginEmail,
  readLoginCooldownUntil,
  remainingCooldownMs,
  writeLoginCooldown,
} from '@/src/lib/login-cooldown';

import { requestMagicLink, type LoginFormState } from '../login/actions';

const initialState: LoginFormState = { ok: false };

function subscribeLoginStorage(onStoreChange: () => void): () => void {
  const id = window.setInterval(onStoreChange, 250);
  const onStorage = () => onStoreChange();
  window.addEventListener('storage', onStorage);
  return () => {
    window.clearInterval(id);
    window.removeEventListener('storage', onStorage);
  };
}

function useLastLoginEmail(): string | null {
  return useSyncExternalStore(subscribeLoginStorage, readLastLoginEmail, () => null);
}

function useCooldownRemaining(email: string | null): number {
  return useSyncExternalStore(
    subscribeLoginStorage,
    () => {
      if (!email) return 0;
      const until = readLoginCooldownUntil(email);
      return until == null ? 0 : remainingCooldownMs(until);
    },
    () => 0,
  );
}

export function VerifyResendForm({ disabled }: { disabled: boolean }) {
  const email = useLastLoginEmail();
  const remainingMs = useCooldownRemaining(email);
  const [state, formAction, pending] = useActionState(requestMagicLink, initialState);

  useEffect(() => {
    if (!state.email) return;
    if (!(state.ok || state.code === 'rate_limited')) return;
    const until =
      Date.now() + (state.retryAfterMs && state.retryAfterMs > 0
        ? state.retryAfterMs
        : LOGIN_MAGIC_LINK_COOLDOWN_MS);
    writeLoginCooldown(state.email, until);
  }, [state]);

  if (!email) {
    return null;
  }

  const coolingDown = remainingMs > 0;
  const submitDisabled = disabled || pending || coolingDown;
  const buttonLabel = pending
    ? 'Sending…'
    : coolingDown
      ? `Resend in ${formatLoginCountdown(remainingMs)}`
      : 'Resend magic link';

  return (
    <form action={formAction} className="mt-8 space-y-3 text-left">
      <input type="hidden" name="email" value={email} />
      {state.message && !state.ok ? (
        <p
          role="alert"
          className="text-sm text-[var(--dd-color-ink-soft)]"
          data-testid="verify-resend-error"
        >
          {state.message}
        </p>
      ) : null}
      {state.ok ? (
        <p
          role="status"
          className="text-sm text-[var(--dd-color-ink-soft)]"
          data-testid="verify-resend-ok"
        >
          If this email can sign in, we sent another link.
        </p>
      ) : null}
      <Button
        type="submit"
        className="w-full"
        disabled={submitDisabled}
        data-testid="verify-resend"
        aria-live="polite"
      >
        {buttonLabel}
      </Button>
    </form>
  );
}
