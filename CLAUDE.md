# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Pixel Grid Studio: a client-only React 19 + Vite app that turns a photo into a grid of gray cells (square, circle, star and other shapes) and exports it as PNG or SVG. No backend, router, state library, linter, or test suite is configured.

## Commands

- `npm install` — install dependencies
- `npm run dev` — Vite dev server
- `npm run build` — production build to `dist/`
- `npm run preview` — serve the built `dist/`

## Deploy

Hosted as a **Cloudflare Worker with static assets** (Workers Builds, not Pages), named `pixelize`, at `pixels.andysimpson.dev`. The domain is from Cloudflare Registrar. Every push to `main` builds and deploys: build command `npm run build`, deploy command `npx wrangler deploy`. [wrangler.jsonc](wrangler.jsonc) serves `./dist`. Its `name` must match the Worker's name in the dashboard. `html_handling: auto-trailing-slash` serves `about.html` at `/about`, which is why the canonical URLs drop `.html`. The Node version comes from `.nvmrc` (22). `vite.config.js` uses `import.meta.dirname`, which needs Node 20.11+. The custom domain is attached in the Worker's Domains settings, not with a `CNAME` file. Check config changes with `npm run build && npx wrangler deploy --dry-run`.

## Site, SEO and ads

[site.config.js](site.config.js) holds the domain, contact email and AdSense IDs. The `site` plugin in `vite.config.js` reads it to fill `%SITE_NAME%`, `%DESCRIPTION%` and `%CONTACT_EMAIL%` in every page, to add canonical/`og:url`/`og:image` tags (only when `url` is set) and the AdSense script (only in builds, only when `adsense.client` is set), and to emit `robots.txt`, `sitemap.xml` and `ads.txt`. Don't hand-write those three files in `public/`. The build is multi-page (`index.html`, `about.html`, `privacy.html`, listed in `PAGES`): add new pages there so they're built and put in the sitemap. The feature strip, how-it-works steps, tips and FAQ (a `<details>` accordion) are static HTML in `index.html` below `#root`, so crawlers see them without JS. Their small gray-grid illustrations are inline SVGs. Styles live in the "Content below the tool" part of `styles.css`. [src/components/AdSlot.jsx](src/components/AdSlot.jsx) is the single in-app ad unit, placed below the workspace. Keep ads away from the upload and export controls, which AdSense counts as an accidental-click risk.

## Architecture

Image logic lives in [src/lib/](src/lib/): `pixelate.js` (decode, cell loop, render, export), `adjust.js` (tone adjustments) and `shapes.js` (shape paths). [src/App.jsx](src/App.jsx) holds UI state only. `renderGrid(canvas, src, opts)` and `exportSvg(src, opts)` take the same `opts`: `{ size, shape, adjust, gap }`.

- **Source pixels live in a ref, not state.** `App` keeps the decoded `{data, width, height}` in `dataRef`. `loadImageData` downscales to at most 1200px on the longest side (`MAX_SIDE`) and returns the raw RGBA. Because the ref doesn't trigger renders, `App` bumps a `version` counter after loading, and the render effect depends on it. Reloading the same image still redraws.
- **Pipeline: edit the photo, then pixelate.** `forEachCell` starts from a per-pixel gray image (Rec. 709 luma, alpha composited onto white; cached per source in a `WeakMap`). `adjustPhoto` applies exposure (a gamma curve on the gray values: black and white stay fixed, midtones and shadows move), contrast clip (percentile stretch over the pixel histogram) and local contrast (wide unsharp mask, radius = longest side / 40 px) to the full-resolution gray. The result is cached for the last source and settings, so changing cell size, shape or gap doesn't recompute it. Each `size×size` block is then averaged to one gray, and only `quantize` (tones) runs on the cell values. Keep photo edits before averaging. Running them on cells makes them edit the pixelated image instead of the photo. `renderGrid` and `exportSvg` both go through `forEachCell`, so the preview and the SVG always match. Each edit is a no-op at its `DEFAULT_ADJUST` value; `tones: 256` (`FULL_TONES`) means no quantizing.
- **Grid gap** (`gap`, default 1px) shrinks each cell by `gap` px. The left/top inset is `floor(gap/2)` so edges stay on whole pixels, and the white background shows through as grid lines.
- **PNG export reads the preview canvas.** `exportPng` calls `toBlob` on the live canvas, so the PNG is at the downscaled source resolution (not the original photo size). `exportSvg` re-runs `forEachCell` from `dataRef` and does not read the canvas.
- **Shapes are path data in [src/lib/shapes.js](src/lib/shapes.js).** Each shape is an SVG path `d` in a unit box from -1 to 1. Three consumers use the same `d`: `renderGrid` (as a `Path2D` with `setTransform`), `exportSvg` (one `<defs>` path placed with `<use>`), and the shape-picker icons in `App`. To add a shape, add an entry to `SHAPES`. Overlapping subpaths, as in the asterisk, rely on the nonzero fill rule, so keep their winding direction the same.
- Edge cells are clipped to the image bounds (`w`/`h` can be smaller than `size`). `square` is special-cased to fill the whole `w×h` cell. Every other shape is scaled into the centered `min(w, h)` square.
- [src/components/Dropdown.jsx](src/components/Dropdown.jsx) is a custom ARIA listbox that replaces the native `<select>`. Don't switch back to `<select>`.
- Rendering runs in `requestAnimationFrame` inside a `useEffect` keyed on `hasImage`, `cell`, `shape`, `adjust`, `gap` and `version`.
- **The UI keeps advanced options folded on purpose.** Only square and circle show until the shape list is expanded (a selected hidden shape stays visible). Tone adjustments sit in a collapsed "More" section, and a dot on it shows when they aren't at their defaults. New advanced settings belong in "More", not in the always-visible rows.
- The canvas is only mounted once an image exists (`hasImage`). `renderGrid` no-ops if the canvas ref is null.
