// Offline first: what the app last loaded is kept on the phone. Without internet the app shows
// that copy (with the time it was saved); when the phone is back online it loads fresh data.
// The member's own data ("m:" keys) is removed from the phone when they log out.
import { create } from 'zustand'

const PREFIX = 'jbs-offline:'
export const OFFLINE_MSG = "You're offline. Connect to the internet and try again."

export function isNetworkError(e) {
  if (e?.offline) return true
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true
  return /failed to fetch|networkerror|network error|load failed|network request failed/i.test(e?.message || String(e || ''))
}

export function offlineError() {
  const e = new Error(OFFLINE_MSG)
  e.offline = true
  return e
}

// savedAt: time of the oldest saved copy on screen, or null when everything shown is fresh
export const useOffline = create(() => ({ savedAt: null }))

function save(key, value) {
  try { localStorage.setItem(PREFIX + key, JSON.stringify({ at: Date.now(), value })) } catch { /* phone storage full: just not saved */ }
}

export function peek(key) {
  try { return JSON.parse(localStorage.getItem(PREFIX + key) || 'null') } catch { return null }
}

// Load fresh data and keep a copy; without internet, give back the copy instead
export async function withOffline(key, load) {
  try {
    const value = await load()
    save(key, value)
    useOffline.setState({ savedAt: null })
    return value
  } catch (e) {
    if (!isNetworkError(e)) throw e
    const saved = peek(key)
    if (!saved) throw offlineError()
    useOffline.setState(s => ({ savedAt: s.savedAt ? Math.min(s.savedAt, saved.at) : saved.at }))
    return saved.value
  }
}

// On logout or account deletion: nothing of the member stays on the phone
export function clearMemberOffline() {
  try {
    Object.keys(localStorage).filter(k => k.startsWith(PREFIX + 'm:')).forEach(k => localStorage.removeItem(k))
  } catch { /* ignore */ }
  useOffline.setState({ savedAt: null })
}
