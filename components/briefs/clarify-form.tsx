'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';

export type ClarifyFormProps = {
  token: string;
  creatorDisplayName: string;
  questions: Array<{ position: number; question: string }>;
};

export function ClarifyForm({
  token,
  creatorDisplayName,
  questions,
}: ClarifyFormProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [answers, setAnswers] = useState<Record<number, string>>(() => {
    const init: Record<number, string> = {};
    for (const q of questions) init[q.position] = '';
    return init;
  });

  if (done) {
    return (
      <div className="mt-8">
        <p className="text-sm font-medium text-[var(--dd-color-accent)]" role="status">
          ✓ Thanks — your answers were sent
        </p>
        <h1 className="mt-2 font-[family-name:var(--dd-font-display)] text-2xl font-bold tracking-tight text-[var(--dd-color-ink)]">
          We&apos;ll keep reviewing your brief to {creatorDisplayName}
        </h1>
        <p className="mt-3 text-[var(--dd-color-ink-soft)]">
          You can close this page. We&apos;ll email you when there&apos;s an update.
        </p>
        <p className="mt-10 text-sm text-[var(--dd-color-muted)]">
          <Link href="/" className="underline-offset-2 hover:underline">
            ← Direct Deals home
          </Link>
        </p>
      </div>
    );
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const first = questions.find((q) => q.position === 1);
    if (first && !(answers[1]?.trim())) {
      setError('Please answer the first question.');
      return;
    }

    const payload = {
      token,
      answers: questions
        .map((q) => ({
          position: q.position as 1 | 2,
          answer: (answers[q.position] ?? '').trim(),
        }))
        .filter((a) => a.answer.length > 0 || a.position === 1),
    };

    setPending(true);
    try {
      const res = await fetch('/api/briefs/clarify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: { code?: string; message?: string };
        } | null;
        const code = data?.error?.code;
        if (code === 'already_answered') {
          setError('This link was already used.');
        } else if (code === 'token_expired') {
          setError('This link is no longer active.');
        } else {
          setError(data?.error?.message ?? 'Could not send answers. Try again.');
        }
        return;
      }
      setDone(true);
    } catch {
      setError('Could not send answers. Try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-8 space-y-6">
      <h1 className="font-[family-name:var(--dd-font-display)] text-2xl font-bold tracking-tight text-[var(--dd-color-ink)]">
        A couple of quick questions about your brief to {creatorDisplayName}
      </h1>

      {questions.map((q, index) => (
        <div key={q.position}>
          <label
            htmlFor={`clarify-${q.position}`}
            className="block text-sm font-medium text-[var(--dd-color-ink)]"
          >
            {q.position}. {q.question}
            {index > 0 ? (
              <span className="ml-1 font-normal text-[var(--dd-color-muted)]">
                (optional)
              </span>
            ) : null}
          </label>
          <textarea
            id={`clarify-${q.position}`}
            name={`answer-${q.position}`}
            rows={3}
            required={q.position === 1}
            maxLength={2000}
            value={answers[q.position] ?? ''}
            onChange={(e) =>
              setAnswers((prev) => ({ ...prev, [q.position]: e.target.value }))
            }
            className="mt-2 w-full rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-white px-3 py-2 text-sm text-[var(--dd-color-ink)] shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--dd-color-accent)]"
          />
        </div>
      ))}

      {error ? (
        <p className="text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}

      <Button type="submit" disabled={pending}>
        {pending ? 'Sending…' : 'Send answers'}
      </Button>
    </form>
  );
}
