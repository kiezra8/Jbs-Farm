import { useEffect, useRef } from 'react'

// Keeps a page up to date with what was changed elsewhere (on the website, in the app, by staff):
// runs `load` every `ms` while the page is on screen, and at once when the user comes back
// to the app or the browser tab, or when the phone is back online.
export function useLiveRefresh(load, ms = 60000) {
  const latest = useRef(load)
  latest.current = load
  useEffect(() => {
    const run = () => { if (!document.hidden) latest.current() }
    const t = setInterval(run, ms)
    document.addEventListener('visibilitychange', run)
    window.addEventListener('online', run)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', run)
      window.removeEventListener('online', run)
    }
  }, [ms])
}
