import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import site from './site.config.js'

const PAGES = ['index.html', 'about.html', 'privacy.html']

const escapeHtml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// Fills %PLACEHOLDERS% in every page, adds URL-dependent and AdSense tags,
// and emits ads.txt, robots.txt and sitemap.xml from site.config.js.
function sitePlugin() {
  const { url, contactEmail, adsense } = site
  // Cloudflare serves about.html at /about (and redirects /about.html there; see wrangler.jsonc),
  // so canonical URLs and the sitemap use the address without .html.
  const pagePath = (file) => (file === 'index.html' ? '/' : `/${file.replace(/\.html$/, '')}`)

  return {
    name: 'site',

    buildStart() {
      const missing = [
        !url && 'url',
        !contactEmail && 'contactEmail',
        !adsense.client && 'adsense.client',
      ].filter(Boolean)
      if (missing.length) {
        this.warn(`site.config.js: not set yet: ${missing.join(', ')}. Fill these in before deploying.`)
      }
    },

    transformIndexHtml(html, ctx) {
      const email = contactEmail || '(contact email not set)'
      html = html
        .replaceAll('%SITE_NAME%', escapeHtml(site.name))
        .replaceAll('%DESCRIPTION%', escapeHtml(site.description))
        .replaceAll('%CONTACT_EMAIL%', escapeHtml(email))

      const tags = []
      if (url) {
        const file = ctx.path.replace(/^\//, '') || 'index.html'
        const pageUrl = url + pagePath(file)
        tags.push(
          { tag: 'link', attrs: { rel: 'canonical', href: pageUrl }, injectTo: 'head' },
          { tag: 'meta', attrs: { property: 'og:url', content: pageUrl }, injectTo: 'head' },
          { tag: 'meta', attrs: { property: 'og:image', content: `${url}/og-image.png` }, injectTo: 'head' },
          { tag: 'meta', attrs: { name: 'twitter:image', content: `${url}/og-image.png` }, injectTo: 'head' },
        )
      }
      // Only in the production build: ads never load on the dev server.
      if (adsense.client && !ctx.server) {
        tags.push(
          { tag: 'meta', attrs: { name: 'google-adsense-account', content: adsense.client }, injectTo: 'head' },
          {
            tag: 'script',
            attrs: {
              async: true,
              src: `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsense.client}`,
              crossorigin: 'anonymous',
            },
            injectTo: 'head',
          },
        )
      }
      return { html, tags }
    },

    generateBundle() {
      const emit = (fileName, source) => this.emitFile({ type: 'asset', fileName, source })

      emit('robots.txt', `User-agent: *\nAllow: /\n${url ? `\nSitemap: ${url}/sitemap.xml\n` : ''}`)

      if (url) {
        const entries = PAGES.map((p) => `  <url><loc>${url}${pagePath(p)}</loc></url>`).join('\n')
        emit(
          'sitemap.xml',
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`,
        )
      }

      if (adsense.client) {
        const pub = adsense.client.replace(/^ca-/, '')
        emit('ads.txt', `google.com, ${pub}, DIRECT, f08c47fec0942fa0\n`)
      }
    },
  }
}

export default defineConfig({
  plugins: [react(), sitePlugin()],
  base: './',
  build: {
    rollupOptions: {
      input: Object.fromEntries(PAGES.map((p) => [p.replace('.html', ''), resolve(import.meta.dirname, p)])),
    },
  },
})
