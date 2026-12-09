/**
 * Shared polished copy for fictional live @alexsample (seeds + data migration).
 * Keep clearly fictional; never present as a real creator.
 */

export const ALEXSAMPLE_HANDLE = 'alexsample';

export const ALEXSAMPLE_PROFILE = {
  displayName: 'Alex Sample',
  bio: 'Sydney-based lifestyle creator covering coastal living, weekend food finds, and small-brand storytelling. I work with agencies and in-house teams on short-form video, Stories, and light event hosting — always with clear briefs and measurable deliverables.',
  niche: 'Lifestyle · food · coastal living',
  bookMeFor: ['Instagram Reels', 'Stories', 'Event hosting', 'Brand ambassadorships'],
  locationLabel: 'Sydney, Australia',
  currency: 'AUD',
  photoUrl: '/brand/logo-mark.svg',
} as const;

export const ALEXSAMPLE_STATS = [
  {
    platform: 'instagram' as const,
    followerCount: 12_500,
    isVisible: true,
    sourceNote: 'fictional example — not a real account',
    profileUrl: 'https://instagram.example/alexsample',
  },
  {
    platform: 'tiktok' as const,
    followerCount: 8_200,
    isVisible: true,
    sourceNote: 'fictional example — not a real account',
    profileUrl: null as string | null,
  },
] as const;

export const ALEXSAMPLE_PACKAGES = [
  {
    title: '1 Reel + 3 Stories',
    description:
      'One 15–30s Reel plus three sequential Stories (product unbox or location shoot). Includes one revision round and usage rights for organic social for 90 days.',
    displayMode: 'starting_from' as const,
    startingFromLabel: 'AUD 1,500',
    sortOrder: 0,
  },
  {
    title: 'Half-day event appearance',
    description:
      'Up to four hours on-site: welcome remarks or MC segment, photo moments with guests, and two Stories posted the same day. Travel within Greater Sydney included.',
    displayMode: 'starting_from' as const,
    startingFromLabel: 'AUD 2,800',
    sortOrder: 1,
  },
  {
    title: '3-month brand retainer',
    description:
      'Two Reels and four Stories per month for three months, plus a monthly planning call. Ideal for product launches and ongoing lifestyle partnerships.',
    displayMode: 'starting_from' as const,
    startingFromLabel: 'AUD 4,500 / month',
    sortOrder: 2,
  },
] as const;

export const ALEXSAMPLE_PAST_BRANDS = [
  {
    name: 'Harbour Swim Co',
    linkUrl: 'https://harbourswim.example',
    sortOrder: 0,
  },
  {
    name: 'Example Tea Co',
    linkUrl: 'https://tea.example',
    sortOrder: 1,
  },
  {
    name: 'North Shore Studio',
    linkUrl: 'https://northshore.example',
    sortOrder: 2,
  },
] as const;

export const ALEXSAMPLE_PUBLIC_NO_GO_SLUGS = ['alcohol', 'gambling'] as const;
