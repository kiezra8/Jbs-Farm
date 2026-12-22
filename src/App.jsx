import { useEffect, useRef } from 'react'
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from './store/useAuthStore'
import { useUIStore } from './store/useUIStore'
import { initSyncEngine, initFirebase, fetchAllFromFirebase } from './services/syncEngine'
import { initSaccoSync } from './services/supabaseSyncEngine'

import AppLayout from './components/layout/AppLayout'

// Pages
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Animals from './pages/Animals'
import Health from './pages/Health'
import Breeding from './pages/Breeding'
import Milk from './pages/Milk'
import Feed from './pages/Feed'
import Staff from './pages/Staff'
import Analytics from './pages/Analytics'
import Reports from './pages/Reports'
import Notifications from './pages/Notifications'
import Settings from './pages/Settings'
import Sacco from './pages/Sacco'
import MemberPortalAdmin from './pages/MemberPortalAdmin'

// Public website + member portal
import SiteLayout from './site/SiteLayout'
import SiteHome from './site/Home'
import { About, ProductsIndex, ProductDetail, Membership, Gallery, Privacy } from './site/Pages'
import SiteNews from './site/News'
import SeoManager from './site/SeoManager'
import SiteChat from './site/Chat'
import SiteAccount from './site/Account'
import DeleteAccountPage from './site/DeleteAccount'

// Protected Route Wrapper
// Only the signed-in admin (the login with the admin role, see store/useAuthStore.js) gets past this.
const ProtectedRoute = () => {
  const { isAuthenticated, authReady } = useAuthStore()
  if (!authReady) {
    return (
      <div className="min-h-screen bg-white" />
    )
  }
  if (!isAuthenticated) return <Navigate to="/login" replace />
  return (
    <AppLayout>
      <Outlet />
    </AppLayout>
  )
}

// A reset-password link can land on any page (for example the home page): take the person to the
// page where they choose the new password. Staff use /login, members /account.
function ResetLinkRedirect() {
  const waiting = useAuthStore(s => s.passwordRecovery || !!s.linkError)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    const page = pathname.replace(/\/+$/, '') || '/'
    if (waiting && page !== '/login' && page !== '/account') navigate('/account', { replace: true })
  }, [waiting, pathname])
  return null
}

function App() {
  const { initTheme } = useUIStore()
  const { isAuthenticated, initAuth } = useAuthStore()
  const syncStarted = useRef(false)
  const cleanupSyncRef = useRef(null)

  useEffect(() => { initTheme(); initAuth() }, [])

  // The farm & Sacco data sync only runs for the logged-in admin, so public
  // website visitors and members never download the system's records.
  useEffect(() => {
    if (!isAuthenticated || syncStarted.current) return
    syncStarted.current = true

    const ok = initFirebase() // farm data backend (now Supabase — see services/syncEngine.js)
    if (ok && navigator.onLine) {
      // Pull latest cloud data so all users see the same records
      fetchAllFromFirebase()
    }

    // Start Supabase sync for all Sacco tables
    initSaccoSync()

    // Start the offline sync engine (queues writes, flushes on reconnect)
    cleanupSyncRef.current = initSyncEngine()
  }, [isAuthenticated])

  useEffect(() => () => {
    cleanupSyncRef.current?.()
    cleanupSyncRef.current = null
    syncStarted.current = false
  }, [])

  return (
    <BrowserRouter>
      <SeoManager />
      <ResetLinkRedirect />
      <Routes>
        <Route path="/login" element={<Login />} />

        {/* Public website & member portal */}
        <Route element={<SiteLayout />}>
          <Route path="/" element={<SiteHome />} />
          <Route path="/about" element={<About />} />
          <Route path="/products" element={<ProductsIndex />} />
          <Route path="/products/:slug" element={<ProductDetail />} />
          <Route path="/membership" element={<Membership />} />
          <Route path="/gallery" element={<Gallery />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/delete-account" element={<DeleteAccountPage />} />
          <Route path="/contact" element={<Navigate to="/about" replace />} />
          <Route path="/news" element={<SiteNews />} />
          <Route path="/chat" element={<SiteChat />} />
          <Route path="/account" element={<SiteAccount />} />
        </Route>

        {/* Admin system (staff sign-in) */}
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/animals" element={<Animals />} />
          <Route path="/health" element={<Health />} />
          <Route path="/breeding" element={<Breeding />} />
          <Route path="/milk" element={<Milk />} />
          <Route path="/feed" element={<Feed />} />
          <Route path="/sacco" element={<Sacco />} />
          <Route path="/member-portal" element={<MemberPortalAdmin />} />
          <Route path="/staff" element={<Staff />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
        
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
