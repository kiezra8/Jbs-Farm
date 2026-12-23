import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { supabase } from '../services/supabaseClient'
import { siteOrigin } from '../native'
import { loginWithGoogle, loginWithPassword, memberAuthBusy, holdMemberAuth, cleanEmail } from '../site/memberApi'
import { useMemberSession } from '../site/useMemberSession'
import { openedFromResetLink, emailLinkError } from '../services/supabaseClient'

// Staff (ADMIN, CHAIRMAN, MANAGER, SECRETARY) each have a row in the Supabase table "profiles"
// (see supabase/roles.sql). Roles live only in the database, never in this code.
const ROLE_LABELS = { ADMIN: 'Staff', CHAIRMAN: 'Chairman', MANAGER: 'Manager', SECRETARY: 'Secretary' }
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
      passwordRecovery: openedFromResetLink, // true after opening a password-reset link
      linkError: emailLinkError,             // the reset link did not work
      user: null,
      googleLogin: null, // { account } or { error } after a member's "Continue with Google" (not saved)

      // Reads the saved Supabase session and follows sign-in / sign-out.
      initAuth: async () => {
        const apply = async (session) => {
          let role = null
          if (session) { try { role = await fetchStaffRole(session.user.id) } catch { role = null } }
          if (memberAuthBusy()) return // a member signing up or in: that code closes the login itself
          if (session && !role && get().passwordRecovery) {
            // A member choosing a new password from the email link: keep the login until it is saved
            set({ isAuthenticated: false, user: null, authReady: true, passwordRecovery: true })
            return
          }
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

      // One sign-in for everyone: staff get the system, members their account. Returns 'staff' or 'member'.
      signIn: async (email, password) => {
        const mail = cleanEmail(email)
        const pass = String(password || '')
        if (!mail) throw new Error('Please enter your email address.')
        if (!pass) throw new Error('Please enter your password.')
        return holdMemberAuth(async () => {
          const { data, error } = await supabase.auth.signInWithPassword({ email: mail, password: pass })
          if (error) {
            if (/invalid login credentials/i.test(error.message)) throw new Error('Incorrect email or password.')
            throw new Error(error.message)
          }
          let role = null
          try { role = await fetchStaffRole(data.user.id) } catch { role = null }
          if (role) {
            set({ isAuthenticated: true, user: staffUser(role) })
            return 'staff'
          }
          // A member: open their account on this device, then close the email login
          let account
          try { account = await loginWithPassword() } finally { await supabase.auth.signOut() }
          useMemberSession.getState().login(account)
          return 'member'
        })
      },

      signInWithGoogle: async () => {
        const { error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: `${siteOrigin()}/account?google=1`, queryParams: { prompt: 'select_account' } },
        })
        if (error) throw new Error(error.message)
      },

      clearGoogleLogin: () => set({ googleLogin: null }),

      clearLinkError: () => set({ linkError: '' }),

      // back: the page the email link opens (members /account, staff /login)
      sendPasswordReset: async (email, back = '/login') => {
        const mail = cleanEmail(email)
        if (!mail) throw new Error('Type your email address first.')
        const { error } = await supabase.auth.resetPasswordForEmail(mail, { redirectTo: `${siteOrigin()}${back}` })
        if (error) throw new Error(/rate|seconds/i.test(error.message) ? 'A link was sent a moment ago. Please wait a minute and try again.' : error.message)
      },

      // Returns 'staff' or 'member'. A member then signs in again with the new password.
      setNewPassword: async (password) => {
        const { data, error } = await supabase.auth.updateUser({ password })
        if (error) {
          if (/session|jwt|expired/i.test(error.message)) throw new Error('This link has expired. Ask for a new one.')
          if (/different from the old/i.test(error.message)) throw new Error('Choose a password different from your old one.')
          if (/weak|characters/i.test(error.message)) throw new Error('Choose a stronger password: at least 8 characters, mixing letters and numbers.')
          throw new Error(error.message)
        }
        let role = null
        try { role = await fetchStaffRole(data.user.id) } catch { role = null }
        if (role) { set({ passwordRecovery: false, isAuthenticated: true, user: staffUser(role) }); return 'staff' }
        set({ passwordRecovery: false })
        await supabase.auth.signOut()
        return 'member'
      },

      logout: async () => {
        set({ isAuthenticated: false, user: null, passwordRecovery: false })
        await supabase.auth.signOut()
      },

    }),
    {
      name: 'jbs-auth-store',
      // Nothing is kept on the device: sign-in state always comes from the Supabase session
      partialize: () => ({}),
      merge: (_persisted, current) => current,
    }
  )
)
