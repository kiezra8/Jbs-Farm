import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, PlayCircle, Images, CalendarDays, Megaphone } from 'lucide-react'
import { CAROUSEL_SLIDES, PRODUCTS, DEFAULT_ACTIVITIES } from './siteContent'
import { listMedia } from './memberApi'
import { useMemberSession } from './useMemberSession'
import { listActiveNews } from './newsApi'
import { useLiveRefresh } from './useLiveRefresh'
import AboutSacco from './AboutSacco'
import VideoGrid from './VideoGrid'

function Carousel({ slides }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const touchX = useRef(null)
  const count = slides.length
  const go = (i) => setIndex((i + count) % count)

  useEffect(() => {
    if (paused) return
    const t = setTimeout(() => go(index + 1), 5500)
    return () => clearTimeout(t)
  }, [index, paused])

  return (
    <div
      className={`s-carousel ${slides[index].logo ? 'on-logo' : ''}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX }}
      onTouchEnd={(e) => {
        if (touchX.current === null) return
        const dx = e.changedTouches[0].clientX - touchX.current
        if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1))
        touchX.current = null
      }}
      aria-roledescription="carousel"
    >
      {slides.map((s, i) => (
        <div key={s.src} className={`s-slide ${s.logo ? 'logo' : ''}`} style={{ opacity: i === index ? 1 : 0, zIndex: i === index ? 1 : 0 }} aria-hidden={i !== index}>
          <img src={s.src} alt={s.title} loading={i === 0 ? 'eager' : 'lazy'} />
          {!s.logo && <div className="s-slide-shade" />}
          {!s.logo && (
            <div className="s-slide-caption">
              <div className="s-slide-title">{s.title}</div>
              <div className="s-slide-text">{s.text}</div>
            </div>
          )}
        </div>
      ))}
      <button className="s-arrow" style={{ left: 12, zIndex: 2 }} onClick={() => go(index - 1)} aria-label="Previous slide"><ChevronLeft size={20} /></button>
      <button className="s-arrow" style={{ right: 12, zIndex: 2 }} onClick={() => go(index + 1)} aria-label="Next slide"><ChevronRight size={20} /></button>
      <div className="s-dots" style={{ zIndex: 2 }}>
        {slides.map((s, i) => (
          <button key={s.src} className={`s-dot ${i === index ? 'active' : ''}`} onClick={() => go(i)} aria-label={`Slide ${i + 1}`} />
        ))}
      </div>
    </div>
  )
}

// SACCO status: the admin's news posts, while they are still showing (members only)
function SaccoStatus() {
  const { member } = useMemberSession()
  const [items, setItems] = useState(null)
  useEffect(() => {
    if (!member) return
    listActiveNews().then(setItems).catch(() => setItems([]))
  }, [member?.memberId])
  useLiveRefresh(() => { if (member) listActiveNews().then(setItems).catch(() => {}) }, 60000)
  if (!member) {
    return (
      <div className="s-card s-empty">
        SACCO status updates are for members.
        <div style={{ marginTop: 12 }}><Link to="/account" className="s-btn s-btn-primary">Log in</Link></div>
      </div>
    )
  }
  if (items === null) return <div className="s-card s-empty">Loading…</div>
  if (items.length === 0) return <div className="s-card s-empty">No SACCO status updates right now.</div>
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {items.map(n => (
        <Link key={n.id} to="/news" className="s-card" style={{ padding: 14, display: 'flex', gap: 12, textDecoration: 'none' }}>
          {n.images?.[0]?.url
            ? <img src={n.images[0].url} alt="" style={{ width: 72, height: 72, borderRadius: 12, objectFit: 'cover', flexShrink: 0 }} />
            : <div style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--s-brown-100)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{n.mediaType === 'video' ? <PlayCircle size={20} className="s-brown" /> : <Megaphone size={20} className="s-brown" />}</div>}
          <div style={{ minWidth: 0 }}>
            <div className="s-ink" style={{ fontWeight: 700, fontSize: 15 }}>{n.title}</div>
            <div className="s-brown" style={{ fontSize: 12, fontWeight: 600, marginTop: 1 }}>{new Date(n.visibleFrom || n.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
            <div className="s-muted" style={{ fontSize: 13.5, marginTop: 3, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{n.body || (n.mediaType === 'video' ? 'New video' : 'New photos')}</div>
          </div>
        </Link>
      ))}
    </div>
  )
}

export function MediaTabs({ videoLimit, statusTab = false }) {
  const [params] = useSearchParams()
  const thirdKey = statusTab ? 'status' : 'activities'
  const [tab, setTab] = useState(['videos', 'images', thirdKey].includes(params.get('tab')) ? params.get('tab') : 'videos')
  const [media, setMedia] = useState([])
  useEffect(() => { listMedia().then(setMedia) }, [])
  useLiveRefresh(() => listMedia().then(setMedia).catch(() => {}), 60000)

  const videos = media.filter(m => m.type === 'video')
  const images = media.filter(m => m.type === 'image')
  const activities = media.filter(m => m.type === 'activity')
  const shownActivities = activities.length ? activities : DEFAULT_ACTIVITIES

  const tabs = [
    { key: 'videos', label: 'Videos', icon: PlayCircle },
    { key: 'images', label: 'Images', icon: Images },
    statusTab
      ? { key: 'status', label: 'SACCO status', icon: Megaphone }
      : { key: 'activities', label: 'Activities', icon: CalendarDays },
  ]

  return (
    <div>
      <div className="s-tabs" role="tablist">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button key={key} role="tab" aria-selected={tab === key} className={`s-tab ${tab === key ? 'active' : ''}`} onClick={() => setTab(key)}>
            <Icon size={16} /> {label}
          </button>
        ))}
      </div>

      <div style={{ marginTop: 14 }}>
        {tab === 'videos' && (
          videos.length === 0
            ? <div className="s-card s-empty">SACCO videos will appear here soon.</div>
            : <VideoGrid videos={videos} limit={videoLimit} />
        )}

        {tab === 'images' && (images.length === 0
          ? <div className="s-card s-empty">SACCO photos will appear here soon.</div>
          : <div className="s-gallery">
            {images.map((m, i) => (
              <figure key={m.id || i} style={{ margin: 0 }}>
                <img src={m.url} alt={m.title} loading="lazy" />
                <figcaption className="s-product-text" style={{ marginTop: 5 }}>{m.title}</figcaption>
              </figure>
            ))}
          </div>
        )}

        {tab === 'status' && <SaccoStatus />}

        {tab === 'activities' && (
          <div className="grid gap-3 md:grid-cols-2">
            {shownActivities.map((a, i) => (
              <div key={a.id || i} className="s-card" style={{ padding: 14, display: 'flex', gap: 12 }}>
                {a.url
                  ? <img src={a.url} alt="" style={{ width: 72, height: 72, borderRadius: 12, objectFit: 'cover', flexShrink: 0 }} />
                  : <div style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--s-green-100)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><CalendarDays size={20} className="s-green" /></div>}
                <div style={{ minWidth: 0 }}>
                  <div className="s-ink" style={{ fontWeight: 700, fontSize: 15 }}>{a.title}</div>
                  {a.eventDate && <div className="s-brown" style={{ fontSize: 12, fontWeight: 600, marginTop: 1 }}>{new Date(a.eventDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</div>}
                  <div className="s-muted" style={{ fontSize: 13.5, marginTop: 3 }}>{a.description}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export function ProductGrid() {
  return (
    <div className="s-products">
      {PRODUCTS.map(p => (
        <Link key={p.key} to={`/chat?order=${p.key}`} className="s-product" style={{ textDecoration: 'none' }}>
          <div className="s-product-card"><img src={p.image} alt={p.name} loading="lazy" /></div>
          <div className="s-product-name">{p.name}</div>
          <div className="s-product-text">{p.short}</div>
        </Link>
      ))}
    </div>
  )
}

function LatestNews() {
  const [items, setItems] = useState(null)
  useEffect(() => { listActiveNews().then(n => setItems(n.slice(0, 2))).catch(() => setItems([])) }, [])
  useLiveRefresh(() => listActiveNews().then(n => setItems(n.slice(0, 2))).catch(() => {}), 60000)
  if (!items || items.length === 0) return null
  return (
    <div className="s-section">
      <div className="s-section-head">
        <div>
          <div className="s-kicker">For members</div>
          <h2 className="s-h2">SACCO news & updates</h2>
        </div>
        <Link to="/news" className="s-link">See all</Link>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {items.map(n => (
          <Link key={n.id} to="/news" className="s-card" style={{ padding: 14, display: 'flex', gap: 12, textDecoration: 'none' }}>
            {n.images?.[0]?.url
              ? <img src={n.images[0].url} alt="" style={{ width: 64, height: 64, borderRadius: 12, objectFit: 'cover', flexShrink: 0 }} />
              : <div style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--s-brown-100)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Megaphone size={20} className="s-brown" /></div>}
            <div style={{ minWidth: 0 }}>
              <div className="s-ink" style={{ fontWeight: 700 }}>{n.title}</div>
              <div className="s-muted" style={{ fontSize: 13, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{n.body || (n.mediaType === 'video' ? 'New video' : 'New photos')}</div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}

export default function Home() {
  const { member } = useMemberSession()
  return (
    <div className="s-wrap" style={{ paddingTop: 16, paddingBottom: 24 }}>
      <h1 className="sr-only">JB's Team 100 Modern Farmers SACCO</h1>
      <Carousel slides={CAROUSEL_SLIDES} />

      <div className="s-section">
        <div className="s-section-head">
          <div>
            <div className="s-kicker">From our farm</div>
            <h2 className="s-h2">Farm products</h2>
          </div>
          <Link to="/products" className="s-link">See all</Link>
        </div>
        <ProductGrid />
      </div>

      <div className="s-section">
        <div className="s-section-head">
          <h2 className="s-h2">Life at the SACCO</h2>
          <Link to="/gallery" className="s-link">See all</Link>
        </div>
        <MediaTabs videoLimit={4} statusTab />
      </div>

      <div className="s-section">
        <AboutSacco />
      </div>

      {member && <LatestNews />}
    </div>
  )
}
