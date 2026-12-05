'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';

export function AdminBriefActions({ briefId }: { briefId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => {
          setMessage(null);
          startTransition(async () => {
            const res = await fetch(`/api/dashboard/briefs/${briefId}/rescreen`, {
              method: 'POST',
            });
            setMessage(res.ok ? 'Rescreen queued.' : 'Rescreen failed (may be rate limited).');
            router.refresh();
          });
        }}
      >
        Rescreen
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => {
          if (!window.confirm('Delete this brief and related data?')) return;
          startTransition(async () => {
            const res = await fetch(`/api/admin/briefs/${briefId}`, { method: 'DELETE' });
            if (res.ok) {
              router.push('/admin/briefs');
              router.refresh();
            } else {
              setMessage('Delete failed.');
            }
          });
        }}
      >
        Delete
      </Button>
      {message ? <p className="w-full text-sm text-[var(--dd-color-ink-soft)]">{message}</p> : null}
    </div>
  );
}
