# Pixel Grid Studio

Turn a photo into a grid of gray. Pick a cell size and shape, then export as PNG or SVG.

## Run

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Deploy (Cloudflare Pages)

1. Push this repo to GitHub.
2. In the Cloudflare dashboard, create a Pages project connected to the repo (Workers & Pages → Create → Pages → Connect to Git), with:
   - Framework preset: **Vite** (or None)
   - Build command: `npm run build`
   - Build output directory: `dist`
   Cloudflare reads the Node version from `.nvmrc`.
3. Buy the domain in Cloudflare (Domain Registration → Register Domains). Then add it under the Pages project → Custom domains. Cloudflare creates the DNS records and the HTTPS certificate.
4. Every push to the production branch redeploys. Other branches get preview URLs on `*.pages.dev`.

## Before deploying

Fill in [site.config.js](site.config.js): your domain, contact email, and AdSense publisher ID and ad slot. The build then adds the AdSense script and canonical tags and generates `ads.txt`, `robots.txt` and `sitemap.xml`. `npm run build` warns about anything still empty.
