import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Home, ShoppingBasket, MessageCircle, LogIn, UserRound, Menu, X } from 'lucide-react'
import { useMemberSession } from './useMemberSession'
import { useAuthStore } from '../store/useAuthStore'
import { supabase } from '../services/supabaseClient'
import { findAccountByCode, countUnreadForMember, subscribeChat } from './memberApi'
import { SACCO_NAME, PRODUCTS } from './siteContent'
import './site.css'

export default function SiteLayout() {
  const { member, logout } = useMemberSession()
  const isAdmin = useAuthStore(s => s.isAuthenticated)
  const [unread, setUnread] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => { setMenuOpen(false) }, [pathname])

  useEffect(() => {
    // White behind the site (also on mobile overscroll); 'important' beats the admin light theme rule
    document.body.style.setProperty('background-color', '#ffffff', 'important')
    return () => { document.body.style.removeProperty('background-color') }
  }, [])

  // Re-check the member's access every visit: a deactivated or deleted account is signed out.
  useEffect(() => {
    if (!member?.accessCode) return
    findAccountByCode(member.accessCode)
      .then(acc => {
        if (!acc || acc.memberId !== member.memberId) logout('Your access code is no longer valid. Please contact the admin.')
        else if (acc.status !== 'active') logout(`Your account has been deactivated${acc.statusReason ? `: ${acc.statusReason}` : '.'}`)
      })
      .catch(() => {})
  }, [member?.accessCode])

  // Unread chat badge
  useEffect(() => {
    if (isAdmin) {
      // Admin: messages from members not yet read
      const refresh = () => supabase.from('chatMessages').select('id', { count: 'exact', head: true })
        .eq('sender', 'member').eq('readByAdmin', false)
        .then(({ count }) => setUnread(count || 0), () => {})
      refresh()
      const unsub = subscribeChat(null, refresh)
      const t = setInterval(refresh, 30000)
      return () => { unsub(); clearInterval(t) }
    }
    if (!member?.memberId) { setUnread(0); return }
    const refresh = () => countUnreadForMember(member.memberId).then(setUnread).catch(() => {})
    refresh()
    const unsub = subscribeChat(member.memberId, refresh)
    const t = setInterval(refresh, 30000)
    return () => { unsub(); clearInterval(t) }
  }, [member?.memberId, isAdmin])

  const pages = [
    { to: '/about', label: 'About' },
    { to: '/products', label: 'Products' },
    { to: '/membership', label: 'Membership' },
    { to: '/gallery', label: 'Gallery' },
    ...(member ? [{ to: '/news', label: 'News' }] : []),
    { to: '/contact', label: 'Contact' },
  ]

  const items = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/products', label: 'Farm products', icon: ShoppingBasket },
    { to: '/chat', label: 'Chat', icon: MessageCircle, badge: unread },
    member || isAdmin
      ? { to: '/account', label: 'Account', icon: UserRound }
      : { to: '/account', label: 'Log in', icon: LogIn },
  ]

  return (
    <div className="jbs-site">
      <header className="s-topbar">
        <div className="s-wrap s-topbar-inner">
          <Link to="/" className="flex items-center gap-2.5" style={{ textDecoration: 'none' }} aria-label="JB's Team 100 home">
            <img src="/site/jbs-emblem.png" alt="JB's Team 100 Modern Farmers SACCO logo" width="42" height="42" />
            <div>
              <div className="s-brand-name">{SACCO_NAME}</div>
              <div className="s-brand-sub">Modern Farmers SACCO</div>
            </div>
          </Link>
          <nav className="s-toplinks" aria-label="Site">
            {pages.map(p => <NavLink key={p.to} to={p.to} className={({ isActive }) => `s-toplink ${isActive ? 'active' : ''}`}>{p.label}</NavLink>)}
          </nav>
          <button className="s-menubtn" onClick={() => setMenuOpen(o => !o)} aria-label="Menu" aria-expanded={menuOpen}>
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
        {menuOpen && (
          <nav className="s-mobilemenu" aria-label="Site menu">
            {pages.map(p => <NavLink key={p.to} to={p.to} className={({ isActive }) => `s-mobilelink ${isActive ? 'active' : ''}`}>{p.label}</NavLink>)}
          </nav>
        )}
      </header>

      <main className="s-main">
        <Outlet />
      </main>

      {pathname !== '/chat' && <footer className="s-footer">
        <div className="s-wrap">
          <div className="flex items-center gap-2.5">
            <img src="/site/jbs-emblem.png" alt="" width="36" height="36" />
            <div>
              <div className="s-brand-name" style={{ fontSize: 15 }}>{SACCO_NAME}</div>
              <div className="s-brand-sub">Modern Farmers SACCO</div>
            </div>
          </div>
          <nav className="s-footer-links" aria-label="Footer">
            <Link to="/about">About us</Link>
            <Link to="/products">Farm products</Link>
            {PRODUCTS.map(p => <Link key={p.key} to={`/products/${p.key}`}>{p.name}</Link>)}
            <Link to="/membership">Become a member</Link>
            <Link to="/gallery">Life at the SACCO</Link>
            <Link to="/contact">Contact us</Link>
          </nav>
          <div className="s-muted" style={{ fontSize: 12, marginTop: 14 }}>© {new Date().getFullYear()} {SACCO_NAME}. Kampala, Uganda.</div>
        </div>
      </footer>}

      <nav className="s-bottomnav" aria-label="Main">
        <div className="s-bottomnav-inner">
          {items.map(({ to, label, icon: Icon, end, badge }) => (
            <NavLink key={label} to={to} end={end} className={({ isActive }) => `s-navitem ${isActive ? 'active' : ''}`}>
              <Icon size={22} strokeWidth={2} />
              <span>{label}</span>
              {badge > 0 && <span className="s-navbadge">{badge > 9 ? '9+' : badge}</span>}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
