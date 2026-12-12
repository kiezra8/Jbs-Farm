import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const useUIStore = create(
  persist(
    (set, get) => ({
      darkMode: false,
      sidebarCollapsed: false,
      mobileMenuOpen: false,
      activeModal: null,
      
      toggleDarkMode: () => {
        const next = !get().darkMode
        set({ darkMode: next })
        if (next) {
          document.documentElement.classList.add('dark')
          document.documentElement.classList.remove('light')
        } else {
          document.documentElement.classList.remove('dark')
          document.documentElement.classList.add('light')
        }
      },
      initTheme: () => {
        const dark = get().darkMode
        if (dark) {
          document.documentElement.classList.add('dark')
          document.documentElement.classList.remove('light')
        } else {
          document.documentElement.classList.remove('dark')
          document.documentElement.classList.add('light')
        }
      },
      toggleSidebar: () => set(s => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setMobileMenu: (v) => set({ mobileMenuOpen: v }),
      openModal: (name) => set({ activeModal: name }),
      closeModal: () => set({ activeModal: null }),
    }),
    {
      name: 'jbs-ui-store',
      version: 1,
      // v1: the white theme became the default, so switch saved dark themes to white once
      migrate: (state, version) => (version < 1 ? { ...state, darkMode: false } : state),
    }
  )
)
