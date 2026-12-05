/**
 * Unofficial mockup banner copy (docs/DEMO_PAGES.md §2, docs/SCREENS.md S3).
 */

export function buildDemoBannerText(displayName: string, agencyName: string | null): string {
  const name = displayName.trim() || 'this creator';
  const agency = agencyName?.trim();
  if (agency) {
    return `UNOFFICIAL MOCKUP: Private preview. Not affiliated with or endorsed by ${name} or ${agency}.`;
  }
  return `UNOFFICIAL MOCKUP: Private preview. Not affiliated with or endorsed by ${name}.`;
}
