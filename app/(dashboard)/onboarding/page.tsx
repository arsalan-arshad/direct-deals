import type { Metadata } from 'next';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';

import { OnboardingForm } from '@/components/onboarding/onboarding-form';
import { needsOnboarding } from '@/src/modules/onboarding';
import { requireDashboardSession } from '@/src/server/require-session';

export const instant = false;

export const metadata: Metadata = {
  title: 'Get started',
  robots: { index: false, follow: false },
};

export default async function OnboardingPage() {
  await connection();
  // Proxy already 307s unauthenticated → /login?next=/onboarding; this is fallback only.
  const session = await requireDashboardSession('/onboarding');

  if (!needsOnboarding(session.roles)) {
    redirect('/dashboard');
  }

  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-6 py-10">
      <p className="text-sm font-medium tracking-wide text-[var(--dd-color-accent)] uppercase">
        Direct Deals
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-[var(--dd-color-ink)]">
        Set up your account
      </h1>
      <p className="mt-3 text-sm text-[var(--dd-color-ink-soft)]">
        Signed in as {session.email}. Choose Creator or Agency to continue. New creator pages stay
        private until an admin approves them.
      </p>
      <OnboardingForm />
    </main>
  );
}
