# Assets

Brand assets and design tokens for **Direct Deals**. The brand is a **placeholder name**: the final name and look are decided after pilots. Colours follow `tokens.css` (ink `#1F2A44`, accent `#E8743B`, paper `#F6F4EF`).

| File | What it is |
|---|---|
| `logo-mark.svg` | Square doorway mark with accent arrow (icons, favicon source). |
| `logo.svg` | Horizontal mark + “Direct Deals” wordmark. |
| `logo-placeholder.svg` | Same as `logo.svg` (kept for older doc links). |
| `banner.svg` | Hero-ready banner (1600×480). |
| `og-template.svg` | Open Graph / Twitter card source (1200×630). |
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
| OG / Twitter | `public/og.png`, `public/twitter-image.png`, plus App Router `app/opengraph-image.png` / `app/twitter-image.png` |

Metadata (icons, `openGraph`, `twitter`) is wired in `app/layout.tsx`. **Demo pages must not use share images that expose creator details** — keep the generic product card above for marketing routes only.

## Still open

- [ ] Final product name and logo after pilots
- [ ] Font files or Google Fonts import for Inter (check licence: SIL OFL)
- [ ] Agency/creator logos: only with permission

## Rules

- Do not add photos of real creators (for example Erin Holland) without their permission. Use a neutral placeholder avatar for demos.
- Do not use other companies' logos (agencies, brands) in seeds or marketing without permission.
