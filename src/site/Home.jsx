import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, PlayCircle, Images, CalendarDays, UserPlus, KeyRound } from 'lucide-react'
import { CAROUSEL_SLIDES, PRODUCTS, DEFAULT_ACTIVITIES, DEFAULT_IMAGES } from './siteContent'
import { listMedia, toEmbedUrl } from './memberApi'
import { useMemberSession } from './useMemberSession'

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

function MediaTabs() {
  const [tab, setTab] = useState('videos')
  const [media, setMedia] = useState([])
  useEffect(() => { listMedia().then(setMedia) }, [])

  const videos = media.filter(m => m.type === 'video')
  const images = media.filter(m => m.type === 'image')
  const activities = media.filter(m => m.type === 'activity')
  const shownImages = images.length ? images : DEFAULT_IMAGES
  const shownActivities = activities.length ? activities : DEFAULT_ACTIVITIES

  const tabs = [
    { key: 'videos', label: 'Videos', icon: PlayCircle },
    { key: 'images', label: 'Images', icon: Images },
    { key: 'activities', label: 'Activities', icon: CalendarDays },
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
            : <div className="grid gap-4 md:grid-cols-2">
                {videos.map(v => {
                  const e = toEmbedUrl(v.url)
                  return (
                    <div key={v.id}>
                      <div className="s-video">
                        {e.kind === 'iframe'
                          ? <iframe src={e.src} title={v.title} allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen loading="lazy" />
                          : <video src={e.src} controls preload="metadata" />}
                      </div>
                      <div className="s-product-name" style={{ fontSize: 15 }}>{v.title}</div>
                      {v.description && <div className="s-product-text">{v.description}</div>}
                    </div>
                  )
                })}
              </div>
        )}

        {tab === 'images' && (
          <div className="s-gallery">
            {shownImages.map((m, i) => (
              <figure key={m.id || i} style={{ margin: 0 }}>
                <img src={m.url} alt={m.title} loading="lazy" />
                <figcaption className="s-product-text" style={{ marginTop: 5 }}>{m.title}</figcaption>
              </figure>
            ))}
          </div>
        )}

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
        <Link key={p.key} to={`/products#${p.key}`} className="s-product" style={{ textDecoration: 'none' }}>
          <div className="s-product-card"><img src={p.image} alt={p.name} loading="lazy" /></div>
          <div className="s-product-name">{p.name}</div>
          <div className="s-product-text">{p.short}</div>
        </Link>
      ))}
    </div>
  )
}

export default function Home() {
  const { member } = useMemberSession()
  return (
    <div className="s-wrap" style={{ paddingTop: 16, paddingBottom: 24 }}>
      <Carousel slides={CAROUSEL_SLIDES} />

      <div className="s-section s-card" style={{ padding: 18 }}>
        <div className="s-kicker">Welcome</div>
        <div className="s-h2" style={{ marginTop: 4 }}>Farmers saving, investing and growing together</div>
        <p className="s-muted" style={{ fontSize: 14.5, marginTop: 6, lineHeight: 1.55 }}>
          JB's Team 100 Modern Farmers SACCO helps members save every month, own shares, and invest in dairy
          farming through our investment club — while the farm supplies fresh milk, yoghurt, manure and feeds.
        </p>
        {!member && (
          <div className="flex flex-wrap gap-2" style={{ marginTop: 14 }}>
            <Link to="/account?view=signup" className="s-btn s-btn-primary"><UserPlus size={17} /> Become a member</Link>
            <Link to="/account?view=code" className="s-btn s-btn-ghost"><KeyRound size={17} /> I have a member code</Link>
          </div>
        )}
      </div>

      <div className="s-section">
        <div className="s-section-head">
          <div>
            <div className="s-kicker">From our farm</div>
            <div className="s-h2">Farm products</div>
          </div>
          <Link to="/products" className="s-link">See all</Link>
        </div>
        <ProductGrid />
      </div>

      <div className="s-section">
        <div className="s-section-head">
          <div>
            <div className="s-kicker">Life at the SACCO</div>
            <div className="s-h2">Videos, images & activities</div>
          </div>
        </div>
        <MediaTabs />
      </div>
    </div>
  )
}
