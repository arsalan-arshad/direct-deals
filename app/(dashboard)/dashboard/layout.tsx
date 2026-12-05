import type { ReactNode } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';

import { needsOnboarding } from '@/src/modules/onboarding';
import { requireDashboardSession } from '@/src/server/require-session';

/** Session cookie read — allow blocking under cacheComponents. */
export const instant = false;

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  await connection();
  const session = await requireDashboardSession();
  if (needsOnboarding(session.roles)) {
    redirect('/onboarding');
  }
  return <>{children}</>;
}
