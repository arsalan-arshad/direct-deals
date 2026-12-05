# Assets

Brand assets and design tokens for **Direct Deals**. The brand is a **placeholder name**: the final name and look are decided after pilots. Colours follow `tokens.css` (ink `#1F2A44`, accent `#E8743B`, paper `#F6F4EF`).

| File | What it is |
|---|---|
| `logo-mark.svg` | Square doorway mark with accent arrow (icons, favicon source). |
| `logo.svg` | Horizontal mark + “Direct Deals” wordmark. |
| `logo-placeholder.svg` | Same as `logo.svg` (kept for older doc links). |
| `banner.svg` | Hero-ready banner (1600×480). |
| `og-template.svg` | Site Open Graph / Twitter card source (1200×630). |
| `github-social.svg` | GitHub repository social preview source (1280×640). |
| `social-linkedin-1200x627.svg` | LinkedIn landscape announcement (1200×627). |
| `social-square-1080.svg` | Square feed announcement (1080×1080). |
| `social-square-gatekeeper-1080.svg` | Square Gatekeeper-focused post (1080×1080). |
| `tokens.css` | Colour, typography, spacing, radius and shadow tokens. |

## Deployable copies

Regenerate rasters from these SVGs:

```bash
pnpm assets:generate
```

| Output | Path |
|---|---|
| Favicon | `app/favicon.ico`, `public/favicon.ico` |
| App icon (SVG) | `app/icon.svg`, `public/icon.svg` |
| Apple touch | `app/apple-icon.png`, `public/apple-icon.png` (180×180) |
| PWA-ish icons | `public/icons/icon-{32,192,512}.png` |
| Brand SVGs/PNGs | `public/brand/*` |
| Site OG / Twitter | `public/og.png`, `public/twitter-image.png`, plus App Router `app/opengraph-image.png` / `app/twitter-image.png` |
| GitHub social preview | `public/github-social.png` (1280×640) — **manual upload** (see below) |
| LinkedIn / feed posts | `public/brand/social/linkedin-1200x627.png`, `square-1080.png`, `square-gatekeeper-1080.png` (+ matching SVGs) |

Metadata (icons, `openGraph`, `twitter`) is wired in `app/layout.tsx`. **Demo pages must not use share images that expose creator details** — keep the generic product card above for marketing routes only.

### GitHub Settings → Social preview

GitHub’s repo card uses a **Social preview** image you upload in the UI; it does not read `public/og.png` from the tree.

1. Generate assets (`pnpm assets:generate`) so `public/github-social.png` is current.
2. Repo **Settings → General → Social preview**.
3. Upload `public/github-social.png` (1280×640).
4. Keep site OG (`public/og.png` / App Router opengraph files) in sync via the same generate script — they stay at 1200×630 for the deployed app.

## Still open

- [ ] Final product name and logo after pilots
- [ ] Font files or Google Fonts import for Inter (check licence: SIL OFL)
- [ ] Agency/creator logos: only with permission

## Rules

- Do not add photos of real creators (for example Erin Holland) without their permission. Use a neutral placeholder avatar for demos.
- Do not use other companies' logos (agencies, brands) in seeds or marketing without permission.
