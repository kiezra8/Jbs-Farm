// Runs after `vite build`. Gives every public page its own HTML file with the
// right <head> (title, description, social preview, structured data) and a plain
// text copy of the page content, so search engines see each page without running
// JavaScript. Also writes sitemap.xml and robots.txt.
//
// The live address comes from SITE_URL in src/site/seo.js (override with VITE_SITE_URL in .env).
import fs from 'fs'
import path from 'path'
import { SEO_PAGES, SITE_NAME, SITE_URL as LIVE_URL, DEFAULT_IMAGE, organizationJsonLd, breadcrumbJsonLd } from '../src/site/seo.js'

const root = path.resolve('dist')
const envFile = fs.existsSync('.env') ? fs.readFileSync('.env', 'utf8') : ''
const fromEnv = (envFile.match(/^VITE_SITE_URL\s*=\s*(.+)$/m) || [])[1]
const SITE_URL = (process.env.SITE_URL || process.env.VITE_SITE_URL || fromEnv || LIVE_URL || '').trim().replace(/\/+$/, '')

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const abs = (u) => (u.startsWith('http') ? u : `${SITE_URL}${u}`)
// Keep the untouched app shell so running this script twice gives the same result
const shellFile = path.join(root, '.app-shell.html')
if (!fs.existsSync(shellFile)) fs.copyFileSync(path.join(root, 'index.html'), shellFile)
const template = fs.readFileSync(shellFile, 'utf8')

function headFor(page, noindex) {
  const url = SITE_URL && !noindex ? `${SITE_URL}${page.path === '/' ? '/' : page.path}` : ''
  const image = page.image || DEFAULT_IMAGE
  const tags = [
    `<title>${esc(page.title)}</title>`,
    `<meta name="description" content="${esc(page.description)}" />`,
    `<meta name="robots" content="${noindex ? 'noindex, nofollow' : 'index, follow'}" />`,
    `<meta property="og:site_name" content="${esc(SITE_NAME)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${esc(page.title)}" />`,
    `<meta property="og:description" content="${esc(page.description)}" />`,
    `<meta property="og:image" content="${esc(SITE_URL ? abs(image) : image)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(page.title)}" />`,
    `<meta name="twitter:description" content="${esc(page.description)}" />`,
    `<meta name="twitter:image" content="${esc(SITE_URL ? abs(image) : image)}" />`,
  ]
  if (url) tags.push(`<meta property="og:url" content="${esc(url)}" />`, `<link rel="canonical" href="${esc(url)}" />`)
  if (!noindex) {
    const ld = [organizationJsonLd(SITE_URL, !!page.withContact)]
    if (page.breadcrumb && SITE_URL) ld.push(breadcrumbJsonLd(SITE_URL, page.breadcrumb))
    tags.push(`<script type="application/ld+json" id="seo-jsonld">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`)
  }
  return tags.join('\n    ')
}

function bodyFor(page) {
  const links = SEO_PAGES.map(p => `<a href="${p.path}">${esc(p.h1)}</a>`).join(' · ')
  return `<div style="font-family:Inter,system-ui,sans-serif;max-width:900px;margin:0 auto;padding:24px;color:#17241c;background:#fff;min-height:100vh">`
    + `<h1>${esc(page.h1)}</h1><p>${esc(page.intro)}</p><nav>${links}</nav></div>`
}

function render(page, noindex) {
  let html = template
    .replace(/<title>[\s\S]*?<\/title>\s*/, '')
    .replace(/\s*<meta name="description"[^>]*>/, '')
    .replace(/\s*<meta name="robots"[^>]*>/, '')
    .replace(/\s*<meta (?:property|name)="(?:og|twitter):[^"]*"[^>]*>/g, '')
    .replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    ${headFor(page, noindex)}`)
  if (!noindex) html = html.replace('<div id="root"></div>', `<div id="root">${bodyFor(page)}</div>`)
  return html
}

function write(route, html) {
  const file = route === '/' ? path.join(root, 'index.html') : path.join(root, route.slice(1), 'index.html')
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, html)
}

// Public pages
for (const page of SEO_PAGES) write(page.path, render(page, false))

// App screens and every other route: never indexed, no page content.
const appRoutes = new Set(['/login', '/account', '/chat', '/news'])
const appSrc = fs.readFileSync('src/App.jsx', 'utf8')
for (const m of appSrc.matchAll(/path="(\/[a-z0-9-]+)"/g)) appRoutes.add(m[1])
for (const p of SEO_PAGES) appRoutes.delete(p.path)
const privatePage = { path: '/', title: SITE_NAME, description: SEO_PAGES[0].description }
for (const r of appRoutes) write(r, render({ ...privatePage }, true))

// robots.txt + sitemap.xml
const today = new Date().toISOString().slice(0, 10)
let robots = 'User-agent: *\nAllow: /\n'
if (SITE_URL) {
  const urls = SEO_PAGES.map(p => `  <url><loc>${SITE_URL}${p.path === '/' ? '/' : p.path}</loc><lastmod>${today}</lastmod><priority>${p.priority || '0.7'}</priority></url>`).join('\n')
  fs.writeFileSync(path.join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`)
  robots += `\nSitemap: ${SITE_URL}/sitemap.xml\n`
} else {
  fs.rmSync(path.join(root, 'sitemap.xml'), { force: true })
}
fs.writeFileSync(path.join(root, 'robots.txt'), robots)

console.log(`SEO: ${SEO_PAGES.length} public pages, ${appRoutes.size} private routes marked noindex.`)
if (!SITE_URL) console.warn('SEO: VITE_SITE_URL is not set in .env, so sitemap.xml, canonical links and full image URLs were skipped.')
