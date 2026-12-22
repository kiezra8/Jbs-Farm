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
    title: SITE_NAME,
    description: "JB's Team 100 Modern Farmers SACCO: farmers saving, owning shares and investing in dairy farming together. Fresh milk, yoghurt, manure and animal feeds from our farm.",
    h1: SITE_NAME,
    intro: ABOUT.intro,
    priority: '1.0',
  },
  {
    path: '/about',
    title: `About us | ${SITE_NAME}`,
    description: "Who we are: a Kampala savings and credit cooperative for modern farmers offering monthly savings, shares, an investment club in dairy cows, and farm produce.",
    h1: "About JB's Team 100 Modern Farmers SACCO",
    intro: `${ABOUT.intro} Find us at ${CONTACT.location}. Phone ${CONTACT.phone}.`,
    withContact: true,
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
    title: `Life at the SACCO | ${SITE_NAME}`,
    description: "Videos, photos and activities from JB's Team 100 Modern Farmers SACCO and its farm in Kampala.",
    h1: 'Life at the SACCO',
    intro: CAROUSEL_SLIDES.filter(s => !s.logo).map(s => `${s.title}. ${s.text}`).join(' '),
    priority: '0.6',
  },
  {
    path: '/privacy',
    title: `Privacy policy | ${SITE_NAME}`,
    description: "How JB's Team 100 Modern Farmers SACCO collects, uses and protects members' information.",
    h1: 'Privacy policy',
    intro: "How JB's Team 100 Modern Farmers SACCO collects, uses and protects members' information, and how to ask to see, correct or delete it.",
    priority: '0.3',
  },
  {
    path: '/delete-account',
    title: `Delete your account | ${SITE_NAME}`,
    description: "Delete your JB's Team 100 Modern Farmers SACCO app account, and what is deleted and kept.",
    h1: 'Delete your account',
    intro: "Delete your JB's Team 100 Modern Farmers SACCO app account with your email and password, or in the app under My details. Your login is deleted at once; savings, shares and transaction records are kept as the law requires.",
    priority: '0.2',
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

// withContact: the address and phone are published only with the About page.
export function organizationJsonLd(siteUrl, withContact = false) {
  const abs = (u) => (u.startsWith('http') ? u : `${siteUrl}${u}`)
  const org = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    alternateName: "JB's Team 100",
    url: siteUrl || undefined,
    logo: siteUrl ? abs('/site/jbs-emblem.png') : undefined,
    description: SEO_PAGES[0].description,
    areaServed: 'Uganda',
  }
  if (withContact) {
    org.address = { '@type': 'PostalAddress', streetAddress: 'Kisakye Plaza, Kiwatule–Ntinda Road', addressLocality: 'Kampala', addressCountry: 'UG' }
    if (CONTACT.phone) org.telephone = `+256${CONTACT.phone.replace(/\D/g, '').replace(/^0/, '')}`
    if (CONTACT.email) org.email = CONTACT.email
  }
  return org
}

export function breadcrumbJsonLd(siteUrl, crumbs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${siteUrl}${path}` })),
  }
}
