// SEO data for the public website. Plain data only (no browser APIs) so it is
// used both in the browser (useSeo) and by scripts/seo-pages.mjs at build time.
import { PRODUCTS, CAROUSEL_SLIDES, ABOUT, CONTACT } from './siteContent.js'

// The live website address (no trailing slash). Used for canonical links, the sitemap and share previews.
export const SITE_URL = 'https://jbsteam100mfsacco.com'
export const SITE_NAME = "JB's Team 100 Modern Farmers SACCO"
export const DEFAULT_IMAGE = '/site/og-image.jpg'

const product = (p) => ({
  path: `/products/${p.key}`,
  title: `${p.name} | ${SITE_NAME}`,
  description: `${p.description} From the JB's Team 100 Modern Farmers SACCO farm, Kampala.`,
  image: p.image,
  h1: p.name,
  intro: p.details.join(' '),
  breadcrumb: [['Home', '/'], ['Farm products', '/products'], [p.name, `/products/${p.key}`]],
})

// Indexable pages, in sitemap order.
export const SEO_PAGES = [
  {
    path: '/',
    title: `${SITE_NAME} | Kampala Branch`,
    description: "JB's Team 100 Modern Farmers SACCO, Kampala Branch: farmers saving, owning shares and investing in dairy farming together. Fresh milk, yoghurt, manure and animal feeds from our farm.",
    h1: SITE_NAME,
    intro: ABOUT.intro,
    priority: '1.0',
  },
  {
    path: '/about',
    title: `About us | ${SITE_NAME}`,
    description: "Who we are: a Kampala savings and credit cooperative for modern farmers offering monthly savings, shares, an investment club in dairy cows, and farm produce.",
    h1: "About JB's Team 100 Modern Farmers SACCO",
    intro: ABOUT.intro,
    priority: '0.8',
  },
  {
    path: '/products',
    title: `Farm products: milk, yoghurt, manure & feeds | ${SITE_NAME}`,
    description: 'Fresh milk, creamy yoghurt, organic cow manure and quality hay, silage and fodder from the JB\'s Team 100 SACCO farm in Kampala.',
    h1: 'Farm products',
    intro: PRODUCTS.map(p => `${p.name}: ${p.description}`).join(' '),
    priority: '0.9',
  },
  ...PRODUCTS.map(product),
  {
    path: '/membership',
    title: `Become a member | ${SITE_NAME}`,
    description: "How to join JB's Team 100 Modern Farmers SACCO: benefits, what you need to sign up, and the steps to get your member code.",
    h1: 'Become a member',
    intro: 'Join the SACCO to save every month, own shares, invest in dairy cows through the investment club and follow your account on your phone.',
    priority: '0.8',
  },
  {
    path: '/gallery',
    title: `Videos, photos & activities | ${SITE_NAME}`,
    description: "Videos, photos and activities from JB's Team 100 Modern Farmers SACCO and its farm in Kampala.",
    h1: 'Videos, photos & activities',
    intro: CAROUSEL_SLIDES.filter(s => !s.logo).map(s => `${s.title}. ${s.text}`).join(' '),
    priority: '0.6',
  },
  {
    path: '/contact',
    title: `Contact us | ${SITE_NAME}`,
    description: `Get in touch with JB's Team 100 Modern Farmers SACCO, ${CONTACT.location}. Ask about membership or order farm products.`,
    h1: 'Contact us',
    intro: `JB's Team 100 Modern Farmers SACCO, Kampala Branch — ${CONTACT.location}.`,
    priority: '0.6',
  },
]

// App screens: never indexed.
export const PRIVATE_PAGES = {
  '/account': { title: `Log in or sign up | ${SITE_NAME}`, description: 'Member login and sign-up.' },
  '/chat':    { title: `Chat | ${SITE_NAME}`, description: 'Member chat.' },
  '/news':    { title: `SACCO news & updates | ${SITE_NAME}`, description: 'News and updates for members.' },
}

export function seoForPath(path) {
  const clean = path.length > 1 ? path.replace(/\/+$/, '') : path
  const page = SEO_PAGES.find(p => p.path === clean)
  if (page) return { ...page, noindex: false }
  if (PRIVATE_PAGES[clean]) return { path: clean, ...PRIVATE_PAGES[clean], noindex: true }
  return { path: clean, title: SITE_NAME, description: SEO_PAGES[0].description, noindex: true }
}

export function organizationJsonLd(siteUrl) {
  const abs = (u) => (u.startsWith('http') ? u : `${siteUrl}${u}`)
  const org = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    alternateName: "JB's Team 100",
    url: siteUrl || undefined,
    logo: siteUrl ? abs('/site/jbs-emblem.png') : undefined,
    description: SEO_PAGES[0].description,
    address: { '@type': 'PostalAddress', addressLocality: 'Kampala', addressCountry: 'UG' },
    areaServed: 'Uganda',
  }
  if (CONTACT.phone) org.telephone = CONTACT.phone
  if (CONTACT.email) org.email = CONTACT.email
  return org
}

export function breadcrumbJsonLd(siteUrl, crumbs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${siteUrl}${path}` })),
  }
}
