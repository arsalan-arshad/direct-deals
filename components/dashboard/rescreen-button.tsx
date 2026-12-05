'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';

export function RescreenButton({ briefId }: { briefId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="mt-4">
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending}
        data-testid="rescreen-button"
        onClick={() => {
          setMessage(null);
          startTransition(async () => {
            const res = await fetch(`/api/dashboard/briefs/${briefId}/rescreen`, {
              method: 'POST',
            });
            if (res.ok) {
              setMessage('Re-screen complete.');
              router.refresh();
            } else if (res.status === 429) {
              setMessage('Too many re-screens. Try again later.');
            } else {
              setMessage('Re-screen failed.');
            }
          });
        }}
      >
        {pending ? 'Re-screening…' : 'Rescreen'}
      </Button>
      {message ? (
        <p className="mt-2 text-sm text-[var(--dd-color-ink-soft)]" role="status">
          {message}
        </p>
      ) : null}
    </div>
  );
}
