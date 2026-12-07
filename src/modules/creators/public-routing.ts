/**
 * Path helpers for /@handle middleware (no Next.js imports).
 * See docs/API_ROUTES.md §1.
 */
import { isReservedHandle, normaliseHandle, validateHandle } from './handles';

export type PublicRoutingDecision =
  | { action: 'next' }
  | { action: 'rewrite'; pathname: string }
  | { action: 'not_found' };

/**
 * Decide how middleware should treat an incoming pathname.
 * Does not look at the database — visibility 404s happen in the page loader.
 */
export function decidePublicRouting(pathname: string): PublicRoutingDecision {
  const atMatch = pathname.match(/^\/@([^/]+)(\/.*)?$/);
  if (atMatch) {
    const rawHandle = atMatch[1] ?? '';
    const rest = atMatch[2] ?? '';
    const validated = validateHandle(rawHandle);
    if (!validated.ok) return { action: 'not_found' };
    if (rest && rest !== '/brief' && !rest.startsWith('/brief/')) {
      return { action: 'not_found' };
    }
    return { action: 'rewrite', pathname: `/${validated.handle}${rest}` };
  }

  const first = pathname.split('/').filter(Boolean)[0];
  if (!first) return { action: 'next' };

  const normalised = normaliseHandle(first);
  if (isReservedHandle(normalised)) return { action: 'next' };
  // Bare creator handles and any other unknown first segment → hard 404 in proxy
  // so Cache Components cannot soft-200 invent paths (ADR-038).
  return { action: 'not_found' };
}
