import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';

import { needsOnboarding } from '@/src/modules/onboarding';
import { requireDashboardSession } from '@/src/server/require-session';

/** Session cookie read — allow blocking under cacheComponents. */
export const instant = false;

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  await connection();
  // Proxy already 307s unauthenticated / needs-onboarding; this is fallback only.
  const session = await requireDashboardSession();
  if (needsOnboarding(session.roles)) {
    redirect('/onboarding');
  }
  return <>{children}</>;
}
