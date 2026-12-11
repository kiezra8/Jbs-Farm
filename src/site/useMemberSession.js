import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// The logged-in member on this device (separate from the admin PIN login).
export const useMemberSession = create(
  persist(
    (set) => ({
      member: null, // { memberId, memberName, accessCode, accountId }
      notice: '',   // shown on the login screen after a forced logout (e.g. deactivated)
      login: (account) => set({
        member: { memberId: account.memberId, memberName: account.memberName, accessCode: account.accessCode, accountId: account.id },
        notice: '',
      }),
      logout: (notice = '') => set({ member: null, notice }),
      clearNotice: () => set({ notice: '' }),
    }),
    { name: 'jbs-member-session' }
  )
)
