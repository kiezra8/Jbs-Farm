import { useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { Home, ShoppingBasket, MessageCircle, LogIn, UserRound } from 'lucide-react'
import { useMemberSession } from './useMemberSession'
import { findAccountByCode, countUnreadForMember, subscribeChat } from './memberApi'
import { SACCO_NAME, SACCO_BRANCH } from './siteContent'
import './site.css'

export default function SiteLayout() {
  const { member, logout } = useMemberSession()
  const [unread, setUnread] = useState(0)

  useEffect(() => {
    const previous = document.title
    document.title = "JB's Team 100 Modern Farmers SACCO"
    // White behind the site (also on mobile overscroll); 'important' beats the admin light theme rule
    document.body.style.setProperty('background-color', '#ffffff', 'important')
    return () => { document.title = previous; document.body.style.removeProperty('background-color') }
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
    if (!member?.memberId) { setUnread(0); return }
    const refresh = () => countUnreadForMember(member.memberId).then(setUnread).catch(() => {})
    refresh()
    const unsub = subscribeChat(member.memberId, refresh)
    const t = setInterval(refresh, 30000)
    return () => { unsub(); clearInterval(t) }
  }, [member?.memberId])

  const items = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/products', label: 'Farm products', icon: ShoppingBasket },
    { to: '/chat', label: 'Chat', icon: MessageCircle, badge: unread },
    member
      ? { to: '/account', label: 'Account', icon: UserRound }
      : { to: '/account', label: 'Log in', icon: LogIn },
  ]

  return (
    <div className="jbs-site">
      <div className="s-topbar">
        <div className="s-wrap s-topbar-inner">
          <img src="/site/jbs-emblem.png" alt="JB's Team 100 logo" />
          <div>
            <div className="s-brand-name">{SACCO_NAME}</div>
            <div className="s-brand-sub">Modern Farmers SACCO · {SACCO_BRANCH}</div>
          </div>
        </div>
      </div>

      <Outlet />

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
