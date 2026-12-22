import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

// An image that fails to load is hidden instead of showing a broken-image icon.
document.addEventListener('error', (e) => {
  const el = e.target
  if (el && el.tagName === 'IMG') el.classList.add('img-broken')
}, true)

// A new version of the website reaches the installed apps (Android, iPhone home screen) too:
// look for it whenever the app comes back to the screen, and switch to it the next time
// the user leaves the app, so nothing they are doing is interrupted.
if ('serviceWorker' in navigator) {
  const hadVersion = !!navigator.serviceWorker.controller
  let newVersion = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadVersion) return // first install, nothing to swap
    newVersion = true
    if (document.hidden) window.location.reload()
  })
  const check = () => navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {})
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (newVersion) window.location.reload() } else check()
  })
  setInterval(() => { if (!document.hidden) check() }, 30 * 60 * 1000)
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
