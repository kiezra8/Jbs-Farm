import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { supabase } from '../services/supabaseClient'

// The admin is the Supabase login that carries role "admin" in its app metadata.
// That role is set only in the database (see supabase/admin_role.sql) and users cannot change it themselves.
const isAdminUser = (user) => user?.app_metadata?.role === 'admin'

let authListener = null

export const useAuthStore = create(
  persist(
    (set, get) => ({
      isAuthenticated: false,
      authReady: false,        // true once the saved Supabase session has been checked
      passwordRecovery: false, // true after opening a password-reset link
      user: null,
      googleEmail: '', // verified email from a non-admin "Continue with Google" sign-in (not saved)
      pin: '1234', // kept for changePin in Settings; no longer opens the system

      // Reads the saved Supabase session and follows sign-in / sign-out.
      initAuth: async () => {
        const apply = async (session) => {
          const email = session?.user?.email
          if (session && !isAdminUser(session.user)) {
            // Not the admin: keep only the verified Google email so the website can open that member's portal
            const isGoogle = session.user?.app_metadata?.provider === 'google'
            await supabase.auth.signOut()
            set({ isAuthenticated: false, user: null, authReady: true, ...(isGoogle && email ? { googleEmail: email.toLowerCase() } : {}) })
            return
          }
          set({
            isAuthenticated: !!session,
            user: session ? { name: 'Admin', role: 'admin' } : null,
            authReady: true,
          })
        }
        if (!authListener) {
          authListener = supabase.auth.onAuthStateChange((event, session) => {
            if (event === 'PASSWORD_RECOVERY') set({ passwordRecovery: true })
            // Run outside the auth callback (supabase-js recommendation)
            setTimeout(() => apply(session), 0)
          })
        }
        const { data } = await supabase.auth.getSession()
        await apply(data.session)
      },

      signIn: async (email, password) => {
        const { data, error } = await supabase.auth.signInWithPassword({ email: String(email || '').trim(), password })
        if (error) {
          if (/not confirmed/i.test(error.message)) throw new Error('Confirm your email first: open the link Supabase sent to your inbox.')
          if (/invalid login credentials/i.test(error.message)) throw new Error('Wrong email or password.')
          throw new Error(error.message)
        }
        if (!isAdminUser(data.user)) {
          await supabase.auth.signOut()
          throw new Error('Wrong email or password.')
        }
        set({ isAuthenticated: true, user: { name: 'Admin', role: 'admin' } })
        return true
      },

      signInWithGoogle: async () => {
        const { error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: `${window.location.origin}/account?google=1`, queryParams: { prompt: 'select_account' } },
        })
        if (error) throw new Error(error.message)
      },

      clearGoogleEmail: () => set({ googleEmail: '' }),

      sendPasswordReset: async (email) => {
        const { error } = await supabase.auth.resetPasswordForEmail(String(email || '').trim(), { redirectTo: `${window.location.origin}/login` })
        if (error) throw new Error(error.message)
      },

      setNewPassword: async (password) => {
        const { error } = await supabase.auth.updateUser({ password })
        if (error) throw new Error(error.message)
        set({ passwordRecovery: false })
      },

      logout: async () => {
        set({ isAuthenticated: false, user: null, passwordRecovery: false })
        await supabase.auth.signOut()
      },

      changePin: (oldPin, newPin) => {
        if (oldPin === get().pin) {
          set({ pin: newPin })
          return true
        }
        return false
      },
    }),
    {
      name: 'jbs-auth-store',
      // Only the PIN is stored here. Sign-in state always comes from the Supabase session,
      // so an old "logged in with PIN" flag saved on a device can no longer open the system.
      partialize: (s) => ({ pin: s.pin }),
      merge: (persisted, current) => ({ ...current, pin: persisted?.pin ?? current.pin }),
    }
  )
)
