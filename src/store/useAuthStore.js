import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { supabase } from '../services/supabaseClient'
import { loginWithGoogle } from '../site/memberApi'

// Staff (ADMIN, CHAIRMAN, MANAGER, SECRETARY) each have a row in the Supabase table "profiles"
// (see supabase/roles.sql). Roles live only in the database, never in this code.
const ROLE_LABELS = { ADMIN: 'Admin', CHAIRMAN: 'Chairman', MANAGER: 'Manager', SECRETARY: 'Secretary' }
async function fetchStaffRole(userId) {
  const { data, error } = await supabase.from('profiles').select('role, active').eq('id', userId).maybeSingle()
  if (error) {
    if (/profiles|relation|schema cache/i.test(error.message)) throw new Error('Staff roles are not set up yet: run supabase/roles.sql in the Supabase SQL Editor.')
    throw new Error(error.message)
  }
  return data && data.active ? data.role : null
}
const staffUser = (role) => ({ name: ROLE_LABELS[role] || 'Staff', role })

let authListener = null

export const useAuthStore = create(
  persist(
    (set, get) => ({
      isAuthenticated: false,
      authReady: false,        // true once the saved Supabase session has been checked
      passwordRecovery: false, // true after opening a password-reset link
      user: null,
      googleLogin: null, // { account } or { error } after a member's "Continue with Google" (not saved)
      pin: '1234', // kept for changePin in Settings; no longer opens the system

      // Reads the saved Supabase session and follows sign-in / sign-out.
      initAuth: async () => {
        const apply = async (session) => {
          let role = null
          if (session) { try { role = await fetchStaffRole(session.user.id) } catch { role = null } }
          if (session && !role) {
            // Not staff: a member signing in with Google gets their account, then the Google session is closed
            const isGoogle = session.user?.app_metadata?.provider === 'google'
            const googleLogin = isGoogle ? await loginWithGoogle().then(account => ({ account }), e => ({ error: e.message })) : null
            await supabase.auth.signOut()
            set({ isAuthenticated: false, user: null, authReady: true, ...(googleLogin ? { googleLogin } : {}) })
            return
          }
          set({
            isAuthenticated: !!session,
            user: session ? staffUser(role) : null,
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
        const cleanEmail = String(email || '').toLowerCase().trim()
        const cleanPass = String(password || '').trim()
        if (!cleanEmail) throw new Error('Please enter your email address.')
        if (!cleanPass) throw new Error('Please enter your password.')
        const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password: cleanPass })
        if (error) {
          if (/not confirmed/i.test(error.message)) throw new Error('Confirm your email first: open the link Supabase sent to your inbox.')
          if (/invalid login credentials/i.test(error.message)) throw new Error('Incorrect email or password.')
          throw new Error(error.message)
        }
        let role = null
        try { role = await fetchStaffRole(data.user.id) } catch (e) { await supabase.auth.signOut(); throw e }
        if (!role) {
          await supabase.auth.signOut()
          throw new Error(`${cleanEmail} has no active staff role. In Supabase, open Table Editor → profiles and tick active on this email.`)
        }
        set({ isAuthenticated: true, user: staffUser(role) })
        return true
      },

      signInWithGoogle: async () => {
        const { error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: `${window.location.origin}/account?google=1`, queryParams: { prompt: 'select_account' } },
        })
        if (error) throw new Error(error.message)
      },

      clearGoogleLogin: () => set({ googleLogin: null }),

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
