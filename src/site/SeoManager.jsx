import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { seoForPath, organizationJsonLd, breadcrumbJsonLd, DEFAULT_IMAGE, SITE_NAME, SITE_URL as LIVE_URL } from './seo'

const SITE_URL = (import.meta.env.VITE_SITE_URL || LIVE_URL).replace(/\/+$/, '')

function setMeta(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`)
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el) }
  el.setAttribute('content', content)
}
function setLink(rel, href) {
  let el = document.head.querySelector(`link[rel="${rel}"]`)
  if (!el) { el = document.createElement('link'); el.setAttribute('rel', rel); document.head.appendChild(el) }
  el.setAttribute('href', href)
}
function setJsonLd(data) {
  let el = document.getElementById('seo-jsonld')
  if (!el) { el = document.createElement('script'); el.type = 'application/ld+json'; el.id = 'seo-jsonld'; document.head.appendChild(el) }
  el.textContent = JSON.stringify(data)
}

// Keeps <head> right for every route. Pages outside the public website
// (admin screens, member screens) are always marked noindex.
export default function SeoManager() {
  const { pathname } = useLocation()
  useEffect(() => {
    const base = SITE_URL
    const page = seoForPath(pathname)
    const url = `${base}${page.path === '/' ? '/' : page.path}`
    const image = (page.image || DEFAULT_IMAGE).startsWith('http') ? (page.image || DEFAULT_IMAGE) : `${base}${page.image || DEFAULT_IMAGE}`

    document.title = page.title
    setMeta('name', 'description', page.description)
    setMeta('name', 'robots', page.noindex ? 'noindex, nofollow' : 'index, follow')
    setMeta('property', 'og:site_name', SITE_NAME)
    setMeta('property', 'og:type', 'website')
    setMeta('property', 'og:title', page.title)
    setMeta('property', 'og:description', page.description)
    setMeta('property', 'og:url', url)
    setMeta('property', 'og:image', image)
    setMeta('name', 'twitter:card', 'summary_large_image')
    setMeta('name', 'twitter:title', page.title)
    setMeta('name', 'twitter:description', page.description)
    setMeta('name', 'twitter:image', image)
    setLink('canonical', url)
    const ld = [organizationJsonLd(base, !!page.withContact)]
    if (page.breadcrumb) ld.push(breadcrumbJsonLd(base, page.breadcrumb))
    setJsonLd(ld)
  }, [pathname])
  return null
}
