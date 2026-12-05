import { PostHog } from 'posthog-node';

/**
 * Server-side PostHog client for Route Handlers / Server Actions.
 * Returns null when NEXT_PUBLIC_POSTHOG_KEY is unset.
 * Callers that capture must `await client.shutdown()` (or `after(() => client.shutdown())`).
 * Do not put emails, names, brief text, or other PII in event properties.
 */
export function createPostHogClient(): PostHog | null {
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!key) return null;

  return new PostHog(key, {
    host: process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com',
    flushAt: 1,
    flushInterval: 0,
  });
}
