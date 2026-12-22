import { createClient } from '@supabase/supabase-js'

// The project address and its public (anon) key. They are meant to be public: every visitor's browser
// downloads them, and the database rules decide what they can do. Kept here so that a build without
// a .env file (the host building from GitHub) still works; a .env value overrides them.
const PUBLIC_URL = 'https://hkdcfkmtdlmslhasrnhv.supabase.co'
const PUBLIC_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhrZGNma210ZGxtc2xoYXNybmh2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQxMDE2MDEsImV4cCI6MjA5OTY3NzYwMX0.TB27Z8U-xipyyHvOzxfk3ry0wk53mL7lN6j0824JGqQ'
// Opened from a "reset your password" email (Supabase removes this from the address once it has read it)
const linkHash = typeof window !== 'undefined' ? new URLSearchParams((window.location.hash || '').replace(/^#/, '')) : new URLSearchParams()
export const openedFromResetLink = linkHash.get('type') === 'recovery'
// An email link that did not work (expired or already used): Supabase sends the person back with #error_code=...
export const emailLinkError = linkHash.get('error_code') ? 'This link has expired or was already used. Ask for a new one below.' : ''

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || PUBLIC_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || PUBLIC_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  realtime: {
    params: { eventsPerSecond: 10 },
  },
})
