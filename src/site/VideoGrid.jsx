import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Play, X, ChevronRight } from 'lucide-react'
import { toEmbedUrl } from './memberApi'
import VideoFrame from './VideoFrame'

// Small video cards (2 per row on phones, 4 on wide screens). Tapping one plays it in a viewer.
function VideoThumb({ video, onOpen }) {
  const e = toEmbedUrl(video.url)
  return (
    <button type="button" onClick={onOpen} style={{ display: 'block', width: '100%', padding: 0, border: 0, background: 'none', cursor: 'pointer', textAlign: 'left' }} aria-label={`Play ${video.title}`}>
      <div style={{ position: 'relative', aspectRatio: '16 / 10', borderRadius: 14, overflow: 'hidden', background: '#17241c' }}>
        {e.thumb
          ? <img src={e.thumb} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          : e.kind === 'video'
            ? <video src={`${e.src}#t=0.5`} preload="metadata" muted playsInline tabIndex={-1} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', pointerEvents: 'none' }} />
            : null}
        <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(180deg, rgba(0,0,0,0) 40%, rgba(0,0,0,.35))' }}>
          <span style={{ width: 40, height: 40, borderRadius: '50%', background: 'rgba(255,255,255,.92)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 10px rgba(0,0,0,.25)' }}>
            <Play size={18} fill="#0b5e35" color="#0b5e35" style={{ marginLeft: 2 }} />
          </span>
        </span>
      </div>
      <div className="s-ink" style={{ fontWeight: 600, fontSize: 13.5, marginTop: 6, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', lineHeight: 1.3 }}>{video.title}</div>
    </button>
  )
}

function VideoViewer({ video, onClose }) {
  useEffect(() => {
    const onKey = (ev) => { if (ev.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [])
  return (
    <div role="dialog" aria-modal="true" aria-label={video.title} onClick={onClose}
      style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(0,0,0,.88)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <button type="button" onClick={onClose} aria-label="Close"
        style={{ position: 'absolute', top: 14, right: 14, width: 42, height: 42, borderRadius: '50%', border: 0, background: 'rgba(255,255,255,.15)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
        <X size={20} />
      </button>
      <div onClick={ev => ev.stopPropagation()} style={{ width: '100%', maxWidth: 900 }}>
        <VideoFrame url={video.url} title={video.title} autoPlay style={{ borderRadius: 12 }} />
        <div style={{ color: '#fff', fontWeight: 700, fontSize: 16, marginTop: 10, textAlign: 'center' }}>{video.title}</div>
        {video.description && <div style={{ color: 'rgba(255,255,255,.75)', fontSize: 13.5, marginTop: 4, textAlign: 'center' }}>{video.description}</div>}
      </div>
    </div>
  )
}

export default function VideoGrid({ videos, limit }) {
  const [open, setOpen] = useState(null)
  const shown = limit ? videos.slice(0, limit) : videos
  return (
    <>
      <div className="s-video-grid">
        {shown.map(v => <VideoThumb key={v.id} video={v} onOpen={() => setOpen(v)} />)}
      </div>
      {limit && videos.length > limit && (
        <Link to="/gallery?tab=videos" className="s-btn s-btn-ghost" style={{ width: '100%', marginTop: 14 }}>
          See more videos ({videos.length - limit}) <ChevronRight size={17} />
        </Link>
      )}
      {open && <VideoViewer video={open} onClose={() => setOpen(null)} />}
    </>
  )
}
