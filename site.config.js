// Site-wide settings. Fill these in before deploying.
// vite.config.js uses them to add the AdSense script, canonical/Open Graph URLs,
// ads.txt, robots.txt and sitemap.xml at build time. App.jsx reads the ad slot.
// Anything left empty is skipped, and `npm run build` lists what's missing.

export default {
  name: 'Pixel Grid Studio',
  description:
    'Free online tool that turns any photo into a grid of gray squares, circles, stars and other shapes. Runs in your browser and exports PNG or SVG.',

  // Your domain, with https:// and no trailing slash, e.g. 'https://pixelgrid.app'.
  url: 'https://pixels.andysimpson.dev',

  // Shown on the About and Privacy pages.
  contactEmail: 'rladmscks0714@gmail.com',

  adsense: {
    // Publisher ID from AdSense → Account → Account information, e.g. 'ca-pub-1234567890123456'.
    client: '',
    // Ad unit ID from AdSense → Ads → By ad unit (a "Display ad", responsive), e.g. '1234567890'.
    // Leave empty to rely on Auto ads only.
    slot: '',
  },
}
