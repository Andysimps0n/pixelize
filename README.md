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

## Deploy (Cloudflare Workers)

The site runs as a Cloudflare Worker named `pixelize` that serves the built `dist/` folder ([wrangler.jsonc](wrangler.jsonc)). It lives at `pixels.andysimpson.dev`.

1. In Cloudflare, go to Workers & Pages → `pixelize` → Settings → Build, and set:
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy`
   Cloudflare reads the Node version from `.nvmrc`.
2. Every push to `main` builds and deploys.
3. To attach the domain, open the Worker's Domains tab (Settings → Domains & Routes), choose Add → Custom domain, and enter `pixels.andysimpson.dev`. Cloudflare creates the DNS record and the HTTPS certificate.

To check the config locally: `npm run build && npx wrangler deploy --dry-run`.

## Before deploying

Fill in [site.config.js](site.config.js): your domain, contact email, and AdSense publisher ID and ad slot. The build then adds the AdSense script and canonical tags and generates `ads.txt`, `robots.txt` and `sitemap.xml`. `npm run build` warns about anything still empty.
