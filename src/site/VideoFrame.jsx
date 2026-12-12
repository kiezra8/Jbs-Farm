import { useState } from 'react'
import { toEmbedUrl } from './memberApi'

// A video box shaped like the video itself, so upright phone videos and
// widescreen videos both fill their card with no black bars.
const MAX_HEIGHT = '72vh'

export default function VideoFrame({ url, title = 'SACCO video', style, autoPlay = false }) {
  const e = toEmbedUrl(url)
  // Width ÷ height. Uploaded videos report their real shape once loaded; links use the shape of the platform.
  const [ratio, setRatio] = useState(e.portrait ? 9 / 16 : 16 / 9)

  const box = {
    position: 'relative',
    width: `min(100%, calc(${MAX_HEIGHT} * ${ratio}))`,
    aspectRatio: String(ratio),
    margin: '0 auto',
    borderRadius: 14,
    overflow: 'hidden',
    background: '#000',
    ...style,
  }
  const fill = { position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0, display: 'block' }

  return (
    <div style={box}>
      {e.kind === 'iframe'
        ? <iframe src={autoPlay ? `${e.src}${e.src.includes('?') ? '&' : '?'}autoplay=1` : e.src} title={title} style={fill} allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" allowFullScreen loading="lazy" />
        : <video
            src={e.src}
            style={{ ...fill, objectFit: 'cover' }}
            controls
            autoPlay={autoPlay}
            playsInline
            preload="metadata"
            onLoadedMetadata={ev => {
              const { videoWidth: w, videoHeight: h } = ev.currentTarget
              if (w && h) setRatio(w / h)
            }}
          />}
    </div>
  )
}
