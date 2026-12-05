import type { Metadata } from 'next';

import { HomeLanding } from '@/components/marketing/home-landing';

export const metadata: Metadata = {
  title: {
    absolute: 'Direct Deals',
  },
  description:
    'Brands send deal briefs to creators. Gatekeeper screens every brief. Creators and agencies decide.',
  robots: { index: true, follow: true },
};

export default function Home() {
  return <HomeLanding />;
}
