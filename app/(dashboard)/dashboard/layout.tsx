import type { ReactNode } from 'react';
import { connection } from 'next/server';

import { requireDashboardSession } from '@/src/server/require-session';

/** Session cookie read — allow blocking under cacheComponents. */
export const instant = false;

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  await connection();
  await requireDashboardSession();
  return <>{children}</>;
}
