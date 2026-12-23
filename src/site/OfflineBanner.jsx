import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { WifiOff } from 'lucide-react'
import { useOffline } from './offline'

const when = (at) => {
  const d = new Date(at), today = new Date().toDateString() === d.toDateString()
  return (today ? 'today at ' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ' at ') +
    d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}

// Shown while the phone has no internet, or while saved (not fresh) data is on screen
export default function OfflineBanner() {
  const savedAt = useOffline(s => s.savedAt)
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false)
    window.addEventListener('online', on); window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])
  const box = useRef(null)
  const show = !online || !!savedAt
  // Full-height screens (the chat) leave room for this notice
  useLayoutEffect(() => {
    const set = () => document.documentElement.style.setProperty('--offline-banner', show && box.current ? box.current.offsetHeight + 'px' : '0px')
    set()
    window.addEventListener('resize', set)
    return () => { window.removeEventListener('resize', set); document.documentElement.style.setProperty('--offline-banner', '0px') }
  }, [show, savedAt, online])
  if (!show) return null
  return (
    <div ref={box} role="status" style={{ background: '#fff7e6', borderBottom: '1px solid #f3dca8', color: '#7a4b00', fontSize: 13, padding: '8px 14px', display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
      <WifiOff size={15} style={{ flexShrink: 0 }} />
      <span>
        {online ? 'Could not reach the SACCO.' : "You're offline."}
        {savedAt ? ` Showing what was saved ${when(savedAt)}. It updates when you're back online.` : ' Saved pages still open; anything new needs internet.'}
      </span>
    </div>
  )
}
