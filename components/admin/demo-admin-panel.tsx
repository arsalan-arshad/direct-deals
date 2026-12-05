'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';

type DemoRow = { id: string; handle: string; displayName: string };

export function DemoAdminPanel({ demos }: { demos: DemoRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [lastToken, setLastToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="mt-6 space-y-8">
      <form
        className="space-y-3 rounded border border-[var(--dd-color-border)] p-4"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          setError(null);
          setLastToken(null);
          startTransition(async () => {
            const res = await fetch('/api/admin/demos', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                handle: fd.get('handle'),
                displayName: fd.get('displayName'),
              }),
            });
            const data = (await res.json().catch(() => ({}))) as {
              rawToken?: string;
              demoUrl?: string;
              error?: { message?: string };
            };
            if (!res.ok) {
              setError(data.error?.message ?? 'Create failed');
              return;
            }
            setLastToken(data.demoUrl ?? data.rawToken ?? null);
            router.refresh();
          });
        }}
      >
        <h2 className="font-semibold">Create demo</h2>
        <input
          name="handle"
          required
          placeholder="handle"
          className="block w-full rounded border px-3 py-2 text-sm"
        />
        <input
          name="displayName"
          required
          placeholder="Display name"
          className="block w-full rounded border px-3 py-2 text-sm"
        />
        <Button type="submit" disabled={pending}>
          Create
        </Button>
      </form>

      {lastToken ? (
        <p className="text-sm" data-testid="demo-token-once">
          Demo link (shown once): <code className="break-all">{lastToken}</code>
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm">
          {error}
        </p>
      ) : null}

      <ul className="space-y-3">
        {demos.map((d) => (
          <li key={d.id} className="rounded border px-4 py-3 text-sm">
            <p className="font-medium">
              @{d.handle} · {d.displayName}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={pending}
                onClick={() => {
                  startTransition(async () => {
                    const res = await fetch(`/api/admin/demo/${d.id}/rotate-token`, {
                      method: 'POST',
                    });
                    const data = (await res.json().catch(() => ({}))) as {
                      demoUrl?: string;
                      token?: string;
                    };
                    if (res.ok) {
                      setLastToken(data.demoUrl ?? data.token ?? null);
                    }
                    router.refresh();
                  });
                }}
              >
                Rotate token
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={pending}
                onClick={() => {
                  startTransition(async () => {
                    await fetch(`/api/admin/demo/${d.id}/consent`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        status: 'granted',
                        note: 'Admin recorded via /admin/demos',
                      }),
                    });
                    router.refresh();
                  });
                }}
              >
                Record consent granted
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={pending}
                onClick={() => {
                  startTransition(async () => {
                    await fetch(`/api/admin/demos/${d.id}/disable`, { method: 'POST' });
                    router.refresh();
                  });
                }}
              >
                Disable
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
