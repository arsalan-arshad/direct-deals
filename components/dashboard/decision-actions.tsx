'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { DECLINE_REASON_CATEGORIES } from '@/src/modules/briefs/dashboard-schema';

export function DecisionActions({
  briefId,
  canDecide,
  blockedReason,
}: {
  briefId: string;
  canDecide: boolean;
  blockedReason: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<'accepted' | 'declined' | null>(null);
  const [declineReason, setDeclineReason] = useState<string>('');

  if (!canDecide) {
    return blockedReason ? (
      <p className="mt-6 text-sm text-[var(--dd-color-ink-soft)]">{blockedReason}</p>
    ) : null;
  }

  async function submit(decision: 'accepted' | 'declined') {
    setError(null);
    startTransition(async () => {
      try {
        const body: {
          decision: 'accepted' | 'declined';
          declineReasonCategory?: string;
        } = { decision };
        if (decision === 'declined' && declineReason) {
          body.declineReasonCategory = declineReason;
        }
        const res = await fetch(`/api/dashboard/briefs/${briefId}/decision`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = (await res.json()) as {
          error?: { message?: string };
        };
        if (!res.ok) {
          setError(data.error?.message ?? 'Could not save decision.');
          setConfirm(null);
          return;
        }
        setConfirm(null);
        router.refresh();
      } catch {
        setError('Could not save decision.');
        setConfirm(null);
      }
    });
  }

  return (
    <div className="mt-8 space-y-4">
      {error ? (
        <p className="text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}

      {confirm === null ? (
        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => setConfirm('declined')}
          >
            {pending ? 'Working…' : 'Decline'}
          </Button>
          <Button
            type="button"
            disabled={pending}
            onClick={() => setConfirm('accepted')}
          >
            {pending ? 'Working…' : 'Accept'}
          </Button>
        </div>
      ) : null}

      {confirm === 'accepted' ? (
        <div
          className="rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] p-4"
          role="dialog"
          aria-labelledby="accept-confirm-title"
        >
          <p id="accept-confirm-title" className="font-medium">
            Accept this brief?
          </p>
          <p className="mt-2 text-sm text-[var(--dd-color-ink-soft)]">
            We&apos;ll email both sides with each other&apos;s contact details.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => setConfirm(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={pending}
              onClick={() => void submit('accepted')}
            >
              {pending ? 'Accepting…' : 'Confirm accept'}
            </Button>
          </div>
        </div>
      ) : null}

      {confirm === 'declined' ? (
        <div
          className="rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] p-4"
          role="dialog"
          aria-labelledby="decline-confirm-title"
        >
          <p id="decline-confirm-title" className="font-medium">
            Decline this brief?
          </p>
          <p className="mt-2 text-sm text-[var(--dd-color-ink-soft)]">
            The brand gets a polite update with no scores or internal notes.
          </p>
          <label className="mt-3 flex flex-col gap-1 text-sm">
            <span className="text-[var(--dd-color-muted)]">
              Optional reason (internal)
            </span>
            <select
              className="h-10 rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-white px-3"
              value={declineReason}
              onChange={(e) => setDeclineReason(e.target.value)}
            >
              <option value="">No category</option>
              {DECLINE_REASON_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => setConfirm(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => void submit('declined')}
            >
              {pending ? 'Declining…' : 'Confirm decline'}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
