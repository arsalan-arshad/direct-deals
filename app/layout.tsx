import type { Metadata, Viewport } from 'next';
import { Source_Sans_3, Syne } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

const fontSans = Source_Sans_3({
  subsets: ['latin'],
  variable: '--font-dd-sans',
  display: 'swap',
});

const fontDisplay = Syne({
  subsets: ['latin'],
  variable: '--font-dd-display',
  display: 'swap',
});

const siteUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://deals.arsalandev.studio';
const siteName = 'Direct Deals';
const description =
  'Brands send deal briefs to creators. Gatekeeper screens every brief. Creators and agencies decide.';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: siteName,
    template: `%s · ${siteName}`,
  },
  description,
  applicationName: siteName,
  keywords: [
    'creator deals',
    'brand briefs',
    'influencer outreach',
    'agency approvals',
    'Gatekeeper screening',
  ],
  authors: [{ name: 'Arsalan' }],
  creator: 'Arsalan',
  // App Router also auto-discovers app/icon.svg, app/apple-icon.png, app/favicon.ico,
  // app/opengraph-image.png and app/twitter-image.png. Explicit entries keep public/
  // copies addressable.
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon.ico', sizes: 'any' },
    ],
    apple: [{ url: '/apple-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: '/',
    siteName,
    title: siteName,
    description,
    images: [
      {
        url: '/og.png',
        width: 1200,
        height: 630,
        alt: 'Direct Deals — brands send deal briefs to creators',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: siteName,
    description,
    images: ['/twitter-image.png'],
  },
  // Do not set a default robots here — private routes set noindex; marketing pages
  // opt into indexing. Avoids duplicate index + noindex meta on the same document.
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f6f4ef' },
    { media: '(prefers-color-scheme: dark)', color: '#1f2a44' },
  ],
  colorScheme: 'light',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`h-full antialiased ${fontSans.variable} ${fontDisplay.variable}`}>
      <body className="flex min-h-full flex-col font-sans">
        <a href="#main-content" className="dd-skip-link">
          Skip to main content
        </a>
        <div id="main-content" className="flex min-h-full flex-1 flex-col">
          {children}
        </div>
      </body>
    </html>
  );
}
