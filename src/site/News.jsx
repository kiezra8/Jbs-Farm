import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Megaphone, LogIn, Loader2, X, Clock } from 'lucide-react'
import { useMemberSession } from './useMemberSession'
import { listActiveNews } from './newsApi'
import { toEmbedUrl } from './memberApi'
import { supabase } from '../services/supabaseClient'

const fmt = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

function Video({ url }) {
  const e = toEmbedUrl(url)
  return (
    <div className="s-video" style={{ marginTop: 12 }}>
      {e.kind === 'iframe'
        ? <iframe src={e.src} title="SACCO video" allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen loading="lazy" />
        : <video src={e.src} controls preload="metadata" playsInline />}
    </div>
  )
}

function Photos({ images, onOpen }) {
  const n = images.length
  return (
    <div style={{ display: 'grid', gridTemplateColumns: n === 1 ? '1fr' : 'repeat(2, minmax(0, 1fr))', gap: 6, marginTop: 12 }}>
      {images.map((img, i) => (
        <button key={img.url} onClick={() => onOpen(img.url)} style={{ padding: 0, border: 0, cursor: 'zoom-in', background: 'none' }}>
          <img src={img.url} alt="" loading="lazy" style={{ width: '100%', aspectRatio: n === 1 ? '16 / 10' : '1 / 1', objectFit: 'cover', borderRadius: 12, display: 'block' }} />
        </button>
      ))}
    </div>
  )
}

export default function News() {
  const { member } = useMemberSession()
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(null)

  useEffect(() => {
    if (!member) return
    const load = () => listActiveNews().then(n => { setItems(n); setError('') }).catch(e => setError(e.message))
    load()
    const ch = supabase.channel(`news-${Math.random().toString(36).slice(2, 8)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'saccoNews' }, load)
      .subscribe()
    const t = setInterval(load, 60000) // also drops posts whose time is up
    return () => { supabase.removeChannel(ch); clearInterval(t) }
  }, [member?.memberId])

  if (!member) {
    return (
      <div className="s-wrap" style={{ paddingTop: 40 }}>
        <div className="s-card" style={{ padding: 24, textAlign: 'center', maxWidth: 440, margin: '0 auto' }}>
          <div style={{ width: 56, height: 56, borderRadius: 16, background: 'var(--s-brown-100)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto' }}>
            <Megaphone size={26} className="s-brown" />
          </div>
          <h1 className="s-h2" style={{ marginTop: 12, fontSize: 20 }}>SACCO news & updates</h1>
          <p className="s-muted" style={{ fontSize: 14, marginTop: 6 }}>News and updates are for members. Log in with your member code to see them.</p>
          <Link to="/account?view=code" className="s-btn s-btn-primary" style={{ marginTop: 16 }}><LogIn size={17} /> Log in</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="s-wrap" style={{ paddingTop: 20, paddingBottom: 24, maxWidth: 720 }}>
      <div className="s-kicker">For members</div>
      <h1 className="s-h2" style={{ fontSize: 26 }}>SACCO news & updates</h1>

      {error && <div className="s-alert s-alert-error" style={{ marginTop: 14 }}>{error}</div>}
      {!items && !error && <div className="s-empty"><Loader2 size={22} className="s-spin" /></div>}
      {items && items.length === 0 && <div className="s-card s-empty" style={{ marginTop: 16 }}>No updates right now. Check back soon.</div>}

      <div className="grid gap-4" style={{ marginTop: 16 }}>
        {(items || []).map(n => (
          <article key={n.id} className="s-card" style={{ padding: 16 }}>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="s-muted" style={{ fontSize: 12.5 }}>{fmt(n.visibleFrom)}</span>
              {Date.now() - new Date(n.visibleFrom).getTime() < 3 * 864e5 && <span className="s-pill s-pill-green">New</span>}
            </div>
            <h2 className="s-ink" style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: 19, marginTop: 4 }}>{n.title}</h2>
            {n.body && <p className="s-ink" style={{ fontSize: 14.5, marginTop: 6, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{n.body}</p>}
            {n.mediaType === 'images' && n.images?.length > 0 && <Photos images={n.images} onOpen={setOpen} />}
            {n.mediaType === 'video' && n.videoUrl && <Video url={n.videoUrl} />}
            {n.visibleUntil && (
              <div className="s-muted flex items-center gap-1" style={{ fontSize: 12, marginTop: 10 }}><Clock size={12} /> Available until {fmt(n.visibleUntil)}</div>
            )}
          </article>
        ))}
      </div>

      {open && (
        <div onClick={() => setOpen(null)} style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(0,0,0,0.88)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <img src={open} alt="" style={{ maxWidth: '100%', maxHeight: '100%', borderRadius: 10 }} />
          <button aria-label="Close" style={{ position: 'absolute', top: 14, right: 14, background: 'rgba(255,255,255,0.15)', border: 0, borderRadius: 99, padding: 8, color: '#fff', cursor: 'pointer' }}><X size={20} /></button>
        </div>
      )}
    </div>
  )
}
