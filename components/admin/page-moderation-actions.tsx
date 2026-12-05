'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';

export function PageModerationActions({ creatorId }: { creatorId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState('');

  function run(body: Record<string, unknown>) {
    setError(null);
    startTransition(async () => {
      const res = await fetch(`/api/admin/pages/${creatorId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(data.error?.message ?? 'Action failed');
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="mt-2 flex flex-wrap items-end gap-2">
      <Button
        type="button"
        size="sm"
        disabled={pending}
        onClick={() => run({ action: 'approve' })}
      >
        Approve
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => run({ action: 'unpublish' })}
      >
        Unpublish
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => run({ action: 'suspend' })}
      >
        Suspend
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => run({ action: 'verify_ownership', verified: true })}
      >
        Mark verified
      </Button>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs text-[var(--dd-color-muted)]">
          Reject reason
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="mt-1 block w-48 rounded border border-[var(--dd-color-border)] px-2 py-1 text-sm"
          />
        </label>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={pending || !reason.trim()}
          onClick={() => run({ action: 'reject', reason: reason.trim() })}
        >
          Reject
        </Button>
      </div>
      {error ? (
        <p role="alert" className="w-full text-sm text-[var(--dd-color-ink-soft)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
