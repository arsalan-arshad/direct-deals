'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';

export function InternalNoteForm({
  briefId,
  initialNote,
}: {
  briefId: string;
  initialNote: string | null;
}) {
  const router = useRouter();
  const [note, setNote] = useState(initialNote ?? '');
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    startTransition(async () => {
      try {
        const res = await fetch(`/api/dashboard/briefs/${briefId}/note`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ internalNote: note }),
        });
        if (!res.ok) {
          setMessage('Could not save note.');
          return;
        }
        setMessage('Saved.');
        router.refresh();
      } catch {
        setMessage('Could not save note.');
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-2">
      <label className="block text-sm font-medium text-[var(--dd-color-ink)]">
        Internal note
        <span className="ml-1 font-normal text-[var(--dd-color-muted)]">
          (creator/agency only)
        </span>
      </label>
      <textarea
        className="min-h-24 w-full rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-2 text-sm"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={4000}
      />
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? 'Saving…' : 'Save note'}
        </Button>
        {message ? (
          <span className="text-sm text-[var(--dd-color-ink-soft)]">{message}</span>
        ) : null}
      </div>
    </form>
  );
}
