'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';

export function AdminBriefActions({ briefId }: { briefId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [action, setAction] = useState<'rescreen' | 'delete' | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending}
        data-testid="admin-rescreen-button"
        onClick={() => {
          setMessage(null);
          setAction('rescreen');
          startTransition(async () => {
            const res = await fetch(`/api/admin/briefs/${briefId}/rescreen`, {
              method: 'POST',
            });
            setMessage(
              res.ok
                ? 'Rescreen complete.'
                : res.status === 429
                  ? 'Too many re-screens. Try again later.'
                  : 'Rescreen failed.',
            );
            setAction(null);
            router.refresh();
          });
        }}
      >
        {pending && action === 'rescreen' ? 'Re-screening…' : 'Rescreen'}
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => {
          if (!window.confirm('Delete this brief and related data?')) return;
          setAction('delete');
          startTransition(async () => {
            const res = await fetch(`/api/admin/briefs/${briefId}`, { method: 'DELETE' });
            if (res.ok) {
              router.push('/admin/briefs');
              router.refresh();
            } else {
              setMessage('Delete failed.');
              setAction(null);
            }
          });
        }}
      >
        {pending && action === 'delete' ? 'Deleting…' : 'Delete'}
      </Button>
      {message ? (
        <p className="w-full text-sm text-[var(--dd-color-ink-soft)]" role="status">
          {message}
        </p>
      ) : null}
    </div>
  );
}
