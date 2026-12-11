import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { supabase } from '../services/supabaseClient'

// The only account allowed into the admin system.
export const ADMIN_EMAIL = 'israelezrakisakye@gmail.com'

const isAdminEmail = (email) => String(email || '').trim().toLowerCase() === ADMIN_EMAIL

let authListener = null

export const useAuthStore = create(
  persist(
    (set, get) => ({
      isAuthenticated: false,
      authReady: false,        // true once the saved Supabase session has been checked
      passwordRecovery: false, // true after opening a password-reset link
      user: null,
      pin: '1234', // kept for changePin in Settings; no longer opens the system

      // Reads the saved Supabase session and follows sign-in / sign-out.
      initAuth: async () => {
        const apply = async (session) => {
          const email = session?.user?.email
          if (session && !isAdminEmail(email)) {
            await supabase.auth.signOut()
            set({ isAuthenticated: false, user: null, authReady: true })
            return
          }
          set({
            isAuthenticated: !!session,
            user: session ? { name: 'Admin', email, role: 'admin' } : null,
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
        if (!isAdminEmail(email)) throw new Error('This account does not have access to the admin system.')
        const { data, error } = await supabase.auth.signInWithPassword({ email: ADMIN_EMAIL, password })
        if (error) {
          if (/not confirmed/i.test(error.message)) throw new Error('Confirm your email first: open the link Supabase sent to your inbox.')
          if (/invalid login credentials/i.test(error.message)) throw new Error('Wrong email or password. If you have not set a password yet, use "First time? Create the admin password".')
          throw new Error(error.message)
        }
        set({ isAuthenticated: true, user: { name: 'Admin', email: data.user.email, role: 'admin' } })
        return true
      },

      // First-time setup: creates the Supabase login for the admin email only.
      createAdminAccount: async (email, password) => {
        if (!isAdminEmail(email)) throw new Error('Only the SACCO admin email can be registered here.')
        const { data, error } = await supabase.auth.signUp({
          email: ADMIN_EMAIL,
          password,
          options: { emailRedirectTo: `${window.location.origin}/login` },
        })
        if (error) throw new Error(error.message)
        // Supabase returns a user with no identities when the email is already registered
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          throw new Error('The admin account already exists. Sign in, or use "Forgot password".')
        }
        return data.session ? 'signed-in' : 'confirm-email'
      },

      sendPasswordReset: async (email) => {
        if (!isAdminEmail(email)) throw new Error('This account does not have access to the admin system.')
        const { error } = await supabase.auth.resetPasswordForEmail(ADMIN_EMAIL, { redirectTo: `${window.location.origin}/login` })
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
