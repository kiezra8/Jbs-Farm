import { useLocation, Link } from 'react-router-dom'
import { Sun, Moon, Menu, Globe } from 'lucide-react'
import { useUIStore } from '../../store/useUIStore'
import { format } from 'date-fns'

const pageTitles = {
  '/dashboard': 'Dashboard',
  '/animals': 'Animal Management',
  '/health': 'Health Management',
  '/breeding': 'Breeding Management',
  '/milk': 'Milk Production',
  '/feed': 'Feed & Nutrition',
  '/finance': 'Financial Management',
  '/staff': 'Staff Management',
  '/analytics': 'Analytics & Intelligence',
  '/reports': 'Reports',
  '/notifications': 'Notifications',
  '/settings': 'Settings',
  '/sacco': 'SACCO Management',
  '/member-portal': 'Member Management',
}

export default function Topbar() {
  const { darkMode, toggleDarkMode, setMobileMenu, mobileMenuOpen } = useUIStore()
  const location = useLocation()

  const title = pageTitles[location.pathname] || 'JBS Farm'

  return (
    <header className="sticky top-0 z-20 flex items-center justify-between px-4 md:px-6 py-3 border-b"
      style={{
        background: darkMode ? 'rgba(2,6,23,0.85)' : 'rgba(255,255,255,0.95)',
        borderColor: darkMode ? 'rgba(255,255,255,0.06)' : '#e2e8f0',
        backdropFilter: 'blur(20px)',
      }}
    >
      {/* Left */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => setMobileMenu(!mobileMenuOpen)}
          className="md:hidden p-2 rounded-lg hover:bg-white/10 transition-colors text-slate-400"
        >
          <Menu size={18} />
        </button>
        <div>
          <h1 className={`font-display font-bold text-base leading-none ${darkMode ? 'text-white' : 'text-slate-900'}`}>{title}</h1>
          <p className="text-xs text-slate-500 mt-0.5">{format(new Date(), 'EEEE, d MMMM yyyy')}</p>
        </div>
      </div>

      {/* Right */}
      <div className="flex items-center gap-2">
        <Link to="/" title="Go to the website"
          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${darkMode ? 'text-slate-300 hover:bg-white/10' : 'text-slate-700 hover:bg-slate-100'}`}>
          <Globe size={16} /> <span className="hidden sm:inline">Website</span>
        </Link>
        {/* Dark mode */}
        <button onClick={toggleDarkMode}
          className="p-2 rounded-xl hover:bg-white/10 transition-colors text-slate-400 hover:text-white"
          title="Toggle Dark / Light Theme"
        >
          {darkMode ? <Sun size={17} /> : <Moon size={17} />}
        </button>
      </div>
    </header>
  )
}
