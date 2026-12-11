import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

// An image that fails to load is hidden instead of showing a broken-image icon.
document.addEventListener('error', (e) => {
  const el = e.target
  if (el && el.tagName === 'IMG') el.classList.add('img-broken')
}, true)

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

// Keep the logo loading screen up until the first images are ready, so pages never appear half-loaded.
function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = img.onerror = resolve
    img.src = src
  })
}

const PUBLIC_FIRST_IMAGES = ['/site/jbs-emblem.png', '/site/jbs-team-100.jpg', '/site/slide-1.jpg']
const PRODUCT_IMAGES = ['/site/product-milk.jpg', '/site/product-yoghurt.jpg', '/site/product-manure.jpg', '/site/product-feeds.jpg']

function hideSplash() {
  const splash = document.getElementById('app-splash')
  if (!splash) return
  splash.classList.add('hide')
  setTimeout(() => splash.remove(), 400)
}

const path = window.location.pathname
const isPublic = path === '/' || /^\/(about|products|membership|gallery|contact|news|chat|account)(\/|$)/.test(path)
const wanted = isPublic ? [...PUBLIC_FIRST_IMAGES, ...(path === '/' || path.startsWith('/products') ? PRODUCT_IMAGES : [])] : []

Promise.race([
  Promise.all([...wanted.map(loadImage), document.fonts ? document.fonts.ready : null]),
  new Promise((r) => setTimeout(r, 6000)), // never wait longer than 6 seconds on a slow connection
]).then(() => requestAnimationFrame(hideSplash))
