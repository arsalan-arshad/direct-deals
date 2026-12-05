'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

import { Button } from '@/components/ui/button';

export function UserAdminActions({
  userId,
  isPlatformAdmin,
  disabled,
}: {
  userId: string;
  isPlatformAdmin: boolean;
  disabled: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function patch(body: Record<string, unknown>) {
    startTransition(async () => {
      await fetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      router.refresh();
    });
  }

  return (
    <div className="mt-2 flex flex-wrap gap-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => patch({ isPlatformAdmin: !isPlatformAdmin })}
      >
        {isPlatformAdmin ? 'Remove admin' : 'Make admin'}
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => patch({ disabled: !disabled })}
      >
        {disabled ? 'Enable' : 'Disable'}
      </Button>
    </div>
  );
}
