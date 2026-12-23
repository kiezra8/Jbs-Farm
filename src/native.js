// The phone apps (Google Play and App Store) are this same website packed inside a real app with
// Capacitor (capacitor.config.json), so they run on their own, without Chrome, and open offline.
import { Capacitor } from '@capacitor/core'

export const isNativeApp = () => Capacitor.isNativePlatform()

// Links in emails (password reset) and anything shared must point to the website, never to the app's
// own internal address (https://localhost)
export const SITE_URL = 'https://jbsteam100mfsacco.com'
export const siteOrigin = () => (isNativeApp() ? SITE_URL : window.location.origin)

export async function setupNativeApp() {
  if (!isNativeApp()) return
  document.documentElement.classList.add('native-app')
  const [{ App }, { StatusBar, Style }] = await Promise.all([import('@capacitor/app'), import('@capacitor/status-bar')])
  StatusBar.setStyle({ style: Style.Light }).catch(() => {}) // dark icons on the white header
  if (Capacitor.getPlatform() === 'android') StatusBar.setBackgroundColor({ color: '#ffffff' }).catch(() => {})
  // Android back button: go back a page like a normal app, and close the app on the first page
  App.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack && window.location.pathname !== '/') window.history.back()
    else App.exitApp()
  })
}
