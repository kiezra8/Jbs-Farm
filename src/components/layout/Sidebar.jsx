import { useEffect, useState } from 'react'
import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard, Beef, Heart, Baby, Milk, Wheat, DollarSign,
  Users, BarChart3, FileText, Bell, Settings, LogOut, ChevronLeft,
  ChevronRight, Activity, Menu, X, Building2, PiggyBank, UserCheck, Globe, MessageCircle
} from 'lucide-react'
import { useUIStore } from '../../store/useUIStore'
import { useAuthStore } from '../../store/useAuthStore'
import { useSyncStore } from '../../store/useSyncStore'
import { useNotificationStore } from '../../store/useNotificationStore'
import { supabase } from '../../services/supabaseClient'

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/member-portal', icon: UserCheck, label: 'Member Management', badge: 'pending' },
  { to: '/member-portal?tab=chat', icon: MessageCircle, label: 'Member Chat', badge: 'chat' },
  { to: '/animals', icon: Beef, label: 'Animals' },
  { to: '/health', icon: Heart, label: 'Health' },
  { to: '/breeding', icon: Baby, label: 'Breeding' },
  { to: '/milk', icon: Milk, label: 'Milk Production' },
  { to: '/feed', icon: Wheat, label: 'Feed & Nutrition' },
  { to: '/sacco', icon: Building2, label: 'SACCO & Petty Cash' },
  { to: '/staff', icon: Users, label: 'Staff' },
  { to: '/analytics', icon: BarChart3, label: 'Analytics' },
  { to: '/reports', icon: FileText, label: 'Reports' },
  { to: '/settings', icon: Settings, label: 'Settings' },
]

export default function Sidebar() {
  const { darkMode, sidebarCollapsed, toggleSidebar, mobileMenuOpen, setMobileMenu } = useUIStore()
  const { logout, user } = useAuthStore()
  const { isOnline, isSyncing } = useSyncStore()
  const { unreadCount } = useNotificationStore()
  const navigate = useNavigate()

  const handleLogout = () => { logout(); navigate('/login') }

  // New sign-ups waiting for approval, and member messages not yet read
  const location = useLocation()
  const [counts, setCounts] = useState({ pending: 0, chat: 0 })
  useEffect(() => {
    let alive = true
    const load = async () => {
      const [a, c] = await Promise.all([
        supabase.from('memberApplications').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
        supabase.from('chatMessages').select('id', { count: 'exact', head: true }).eq('sender', 'member').eq('readByAdmin', false),
      ])
      if (alive) setCounts({ pending: a.count || 0, chat: c.count || 0 })
    }
    load()
    const t = setInterval(load, 30000)
    const channel = supabase.channel('admin-sidebar-counts')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chatMessages' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'memberApplications' }, load)
      .subscribe()
    return () => { alive = false; clearInterval(t); supabase.removeChannel(channel) }
  }, [])
  const isItemActive = (to) => {
    const [path, query] = to.split('?')
    if (location.pathname !== path) return false
    return (query || '') === location.search.replace(/^\?/, '')
  }

  return (
    <>
      {/* Mobile overlay */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 z-30 md:hidden"
            onClick={() => setMobileMenu(false)}
          />
        )}
      </AnimatePresence>

      <motion.aside
        animate={{ width: sidebarCollapsed ? 72 : 260 }}
        transition={{ duration: 0.3, ease: 'easeInOut' }}
        className={`fixed left-0 top-0 h-full z-40 flex flex-col border-r overflow-hidden
          ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
          ${darkMode ? 'bg-[#0b1329] border-white/10' : 'bg-white border-slate-200 shadow-sm'}
          transition-transform md:transition-none`}
      >
        {/* Header */}
        <div className={`flex items-center justify-between p-4 border-b ${darkMode ? 'border-white/10' : 'border-slate-200'}`}>
          <AnimatePresence mode="wait">
            {!sidebarCollapsed && (
              <motion.div
                initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.2 }}
                className="flex items-center gap-2.5"
              >
                <div className="w-8 h-8 rounded-xl flex items-center justify-center text-sm font-bold text-white shadow-md"
                  style={{ background: 'linear-gradient(135deg, #22c55e, #16a34a)' }}>
                  J
                </div>
                <div>
                  <p className={`font-display font-bold text-sm leading-none ${darkMode ? 'text-white' : 'text-slate-900'}`}>JBS Farm</p>
                  <p className={`text-[10px] mt-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>Management System</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          {sidebarCollapsed && (
            <div className="w-8 h-8 rounded-xl flex items-center justify-center text-sm font-bold mx-auto text-white"
              style={{ background: 'linear-gradient(135deg, #22c55e, #16a34a)' }}>
              J
            </div>
          )}
          {!sidebarCollapsed && (
            <button onClick={toggleSidebar} className={`p-1.5 rounded-lg transition-colors ${darkMode ? 'hover:bg-white/10 text-slate-400 hover:text-white' : 'hover:bg-slate-100 text-slate-600 hover:text-slate-900'}`}>
              <ChevronLeft size={16} />
            </button>
          )}
        </div>

        {/* Online Status */}
        {!sidebarCollapsed && (
          <div className="px-4 py-2 flex items-center gap-2">
            <span className={`status-dot ${isSyncing ? 'syncing' : isOnline ? 'online' : 'offline'}`} />
            <span className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-600 font-medium'}`}>
              {isSyncing ? 'Syncing...' : isOnline ? 'Online' : 'Offline mode'}
            </span>
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-2 px-2 space-y-0.5">
          {navItems.map(({ to, icon: Icon, label, isSubItem, badge }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setMobileMenu(false)}
              className={() =>
                `sidebar-link ${isItemActive(to) ? 'active' : ''} ${sidebarCollapsed ? 'justify-center' : ''} ${isSubItem && !sidebarCollapsed ? 'ml-4 pl-3 border-l border-white/10 text-[13px]' : ''} ${!darkMode ? 'hover:bg-slate-100 hover:text-slate-950 text-slate-700 font-medium' : ''}`
              }
              title={sidebarCollapsed ? label : undefined}
            >
              <div className="relative flex-shrink-0">
                <Icon size={isSubItem ? 15 : 18} />
                {badge && counts[badge] > 0 && sidebarCollapsed && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-[10px] leading-4 text-center" style={{ color: '#fff' }}>{counts[badge]}</span>
                )}
              </div>
              {!sidebarCollapsed && <span className="truncate flex-1">{label}</span>}
              {!sidebarCollapsed && badge && counts[badge] > 0 && (
                <span className="ml-auto min-w-[20px] h-5 px-1.5 rounded-full bg-amber-500 text-[11px] leading-5 text-center" style={{ color: '#fff' }} title={badge === 'chat' ? 'Unread messages' : 'Sign-ups waiting'}>{counts[badge]}</span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* User + Collapse */}
        <div className={`p-3 border-t space-y-1 ${darkMode ? 'border-white/10' : 'border-slate-200'}`}>
          {sidebarCollapsed && (
            <button onClick={toggleSidebar} className="sidebar-link w-full justify-center mb-1">
              <ChevronRight size={18} />
            </button>
          )}
          <Link to="/" onClick={() => setMobileMenu(false)} className={`sidebar-link w-full ${sidebarCollapsed ? 'justify-center' : ''} ${!darkMode ? 'hover:bg-slate-100 text-slate-700 font-medium' : ''}`} title="Go to the website">
            <Globe size={16} />
            {!sidebarCollapsed && <span>Website</span>}
          </Link>
          <button onClick={handleLogout} className={`sidebar-link w-full hover:text-red-500 ${sidebarCollapsed ? 'justify-center' : ''}`} title="Logout">
            <LogOut size={16} />
            {!sidebarCollapsed && <span>Logout</span>}
          </button>
        </div>
      </motion.aside>
    </>
  )
}
