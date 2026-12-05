'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';

export type PendingAgencyInvite = {
  agencyId: string;
  agencyName: string;
  creatorId: string;
  creatorHandle: string;
  creatorDisplayName: string;
};

type Props = {
  invites: PendingAgencyInvite[];
};

export function PendingAgencyInvites({ invites }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (invites.length === 0) return null;

  async function respond(
    invite: PendingAgencyInvite,
    status: 'active' | 'ended',
  ) {
    setError(null);
    const res = await fetch(
      `/api/agencies/${invite.agencyId}/creators/${invite.creatorId}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      },
    );
    if (!res.ok) {
      let message = 'Could not update invite.';
      try {
        const body = (await res.json()) as {
          error?: { message?: string };
        };
        if (body.error?.message) message = body.error.message;
      } catch {
        // ignore
      }
      setError(message);
      return;
    }
    startTransition(() => {
      router.refresh();
    });
  }

  return (
    <section className="mt-8 rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-5 py-5">
      <h2 className="text-sm font-semibold tracking-wide text-[var(--dd-color-ink)] uppercase">
        Agency invites
      </h2>
      <p className="mt-1 text-sm text-[var(--dd-color-ink-soft)]">
        Accept to show a “Managed by” badge and share briefs with the agency.
      </p>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <ul className="mt-4 space-y-3">
        {invites.map((invite) => (
          <li
            key={`${invite.agencyId}-${invite.creatorId}`}
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <p className="text-sm text-[var(--dd-color-ink)]">
              <span className="font-medium">{invite.agencyName}</span> wants to
              manage @{invite.creatorHandle}
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                disabled={pending}
                onClick={() => void respond(invite, 'active')}
              >
                Accept
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pending}
                onClick={() => void respond(invite, 'ended')}
              >
                Decline
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
