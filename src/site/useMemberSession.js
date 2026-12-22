import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { supabase } from '../services/supabaseClient'
import { clearMemberOffline } from './offline'

// The logged-in member on this device (separate from the staff sign-in).
export const useMemberSession = create(
  persist(
    (set, get) => ({
      // accessCode: what the database calls use. After an email sign-in it is a private sign-in key
      // ("S-..."), not the member code; memberNumber is the code, only to show it.
      member: null, // { memberId, memberName, accessCode, memberNumber, accountId }
      notice: '',   // shown on the login screen after a forced logout (e.g. deactivated)
      login: (account) => set({
        member: { memberId: account.memberId, memberName: account.memberName, accessCode: account.token || account.accessCode, memberNumber: account.accessCode, accountId: account.id },
        notice: '',
      }),
      logout: (notice = '') => {
        const key = get().member?.accessCode
        if (key?.startsWith('S-')) supabase.rpc('member_logout', { p_token: key }).then(() => {}, () => {})
        clearMemberOffline() // the member's saved account leaves the phone with them
        set({ member: null, notice })
      },
      clearNotice: () => set({ notice: '' }),
    }),
    { name: 'jbs-member-session' }
  )
)
