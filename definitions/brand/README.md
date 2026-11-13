# Mírdain brand kit and starter website

## What's inside

```
logo/
  svg/   Master vector files (use these first)
  png/   Ready-made PNG exports
brand/
  tokens.css   Colours, type and spacing as CSS variables
website/
  index.html   Starter landing page (open it in a browser, no build step)
  styles.css
  assets/      Logos, fonts (Jost, self-hosted), icons, og-image.png
```

## Logo files (logo/svg)

| File | Use it for |
|---|---|
| `mirdain-lockup.svg` | Main logo (symbol + wordmark) on light backgrounds |
| `mirdain-lockup-reversed.svg` | Main logo on dark backgrounds (#17100f) |
| `mirdain-symbol.svg` / `-reversed.svg` | Symbol alone (light / dark backgrounds) |
| `mirdain-symbol-white.svg` | One-colour white symbol for ruby (#9b1b30) backgrounds |
| `mirdain-wordmark.svg` / `-reversed.svg` | Wordmark alone |
| `mirdain-app-icon.svg` / `-dark.svg` | App icon (ruby / dark) |
| `mirdain-apple-touch-icon.svg` | Square, full-bleed version for iOS |
| `mirdain-og-image.svg` | Source of the 1200×630 social share image |

The wordmark is converted to outlines, so the SVGs look the same everywhere without installing a font.

## Colours

| Name | Hex | Use |
|---|---|---|
| Ruby | `#9b1b30` | Brand colour, buttons, links |
| Ruby deep | `#690f1f` | Hover / pressed |
| Ruby glow | `#ea6f86` | Accents on dark backgrounds |
| Ink | `#1a1214` | Text on light |
| Night | `#17100f` | Dark sections |
| Paper | `#fbf9f8` | Page background |
| Stone | `#e9e3e0` | Borders, alternate sections |

All tokens are in `brand/tokens.css`.

## Typography

Jost (Regular 400, Medium 500), self-hosted in `website/assets/fonts` under its open licence. The wordmark is Jost Medium in capitals with 0.2em letter-spacing.

## Using the starter website

1. Open `website/index.html` in a browser to preview it.
2. Replace the copy, `YOUR-DOMAIN.com` (share image and contact email) and the "Request access" link with your real sign-up form.
3. Upload the `website` folder to any static host (Netlify, Vercel, Cloudflare Pages, GitHub Pages), or move the pieces into your framework: the CSS has no dependencies, and the logos and icons are plain files.

## Logo rules of thumb

- Leave clear space around the logo equal to the height of one gem facet row (about a quarter of the symbol's height).
- Don't recolour the facets, stretch the logo, or put the light version on dark backgrounds, so use the reversed files there.
- Keep the symbol at 16 px or larger. For smaller sizes use the favicon.

## Before you launch

These are first-pass drafts: have a designer review spacing and curves, and run a trademark search before you commit to the name and logo.
