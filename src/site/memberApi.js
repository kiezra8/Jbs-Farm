// Data access for the public website, the member portal and the admin's
// Members Portal page. Tables are created by supabase/member_portal_schema.sql.
import { supabase } from '../services/supabaseClient'
import { restoreFromSupabase } from '../services/supabaseSyncEngine'

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // no 0/O, 1/I

function fail(error, fallback) {
  if (!error) return
  const missing = error.code === 'PGRST205' || /schema cache|does not exist/i.test(error.message || '')
  if (missing) {
    console.warn('[member portal] Supabase table missing: run supabase/member_portal_schema.sql', error)
    throw new Error('This service is temporarily unavailable. Please try again later.')
  }
  throw new Error(error.message || fallback)
}

export function phoneKey(phone) {
  return String(phone || '').replace(/\D/g, '').slice(-9)
}

export function normalizeCode(code) {
  return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^JBS/, '')
}

export function formatCode(code) {
  const c = normalizeCode(code)
  return c ? `JBS-${c}` : ''
}

export function generateAccessCode() {
  const bytes = new Uint8Array(6)
  crypto.getRandomValues(bytes)
  return 'JBS-' + Array.from(bytes, b => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('')
}

// ─── Sign-up ─────────────────────────────────────────────────
export async function submitApplication(form) {
  const compact = v => String(v || '').trim().replace(/[\s\-().]/g, '')
  const record = {
    ...form,
    phone: compact(form.phone),
    nokPhone: compact(form.nokPhone),
    status: 'pending',
    createdAt: new Date().toISOString(),
  }
  const { data, error } = await supabase.from('memberApplications').insert(record).select('id').single()
  fail(error, 'Could not submit your application')
  return data
}

export async function checkApplicationStatus(phone) {
  const key = phoneKey(phone)
  if (key.length < 9) throw new Error('Enter the phone number you used to sign up.')
  const { data, error } = await supabase
    .from('memberApplications')
    .select('phone, status, decisionReason, createdAt, decidedAt')
    .ilike('phone', `%${key}`)
    .order('createdAt', { ascending: false })
    .limit(10)
  fail(error, 'Could not check status')
  return (data || []).find(a => phoneKey(a.phone) === key) || null
}

// ─── Member login & portal ───────────────────────────────────
export async function findAccountByCode(code) {
  const formatted = formatCode(code)
  if (!formatted) return null
  const { data, error } = await supabase.from('memberAccounts').select('*').eq('accessCode', formatted).maybeSingle()
  fail(error, 'Could not check the code')
  return data
}

export async function loginWithCode(code) {
  const account = await findAccountByCode(code)
  if (!account) throw new Error('That code was not found. Check it and try again, or contact the admin.')
  if (account.status !== 'active') {
    throw new Error(`This account has been deactivated${account.statusReason ? `: ${account.statusReason}` : '.'} Please contact the admin.`)
  }
  supabase.from('memberAccounts').update({ lastLoginAt: new Date().toISOString() }).eq('id', account.id).then(() => {})
  return account
}

// "Continue with Google": the Google email must match the email on an approved application.
export async function loginWithGoogleEmail(email) {
  const wanted = String(email || '').trim().toLowerCase()
  if (!wanted) throw new Error('Google did not share an email address.')
  const { data: apps, error } = await supabase
    .from('memberApplications')
    .select('id, memberId, email, status')
    .eq('status', 'approved')
    .ilike('email', wanted)
  fail(error, 'Could not check your Google account')
  const app = (apps || []).find(a => String(a.email || '').trim().toLowerCase() === wanted)
  if (!app) throw new Error('No member account uses this Google account. Log in with your member code, or sign up.')
  let { data: account, error: e2 } = await supabase.from('memberAccounts').select('*').eq('applicationId', app.id).maybeSingle()
  fail(e2, 'Could not check your Google account')
  if (!account && app.memberId) {
    const r = await supabase.from('memberAccounts').select('*').eq('memberId', app.memberId).maybeSingle()
    fail(r.error, 'Could not check your Google account')
    account = r.data
  }
  if (!account) throw new Error('Your application is approved but your account is not ready yet. Please contact the admin.')
  if (account.status !== 'active') {
    throw new Error(`This account has been deactivated${account.statusReason ? `: ${account.statusReason}` : '.'} Please contact the admin.`)
  }
  supabase.from('memberAccounts').update({ lastLoginAt: new Date().toISOString() }).eq('id', account.id).then(() => {})
  return account
}

export async function getPortalData(memberId) {
  const [m, sh, sv, ys, inv, tx] = await Promise.all([
    supabase.from('saccoMembers').select('*').eq('id', memberId).maybeSingle(),
    supabase.from('saccoShares').select('*').eq('memberId', memberId).maybeSingle(),
    supabase.from('saccoSavings').select('*').eq('memberId', memberId).maybeSingle(),
    supabase.from('saccoYearlySavings').select('*').eq('memberId', memberId),
    supabase.from('saccoInvestors').select('*').eq('memberId', memberId),
    supabase.from('saccoTransactions').select('*').like('description', `[mid:${memberId}]%`).order('date', { ascending: false }),
  ])
  for (const r of [m, sh, sv, ys, inv, tx]) fail(r.error, 'Could not load your account')
  return {
    member: m.data ? restoreFromSupabase('saccoMembers', m.data) : null,
    shares: sh.data,
    savings: sv.data,
    yearlySavings: (ys.data || []).sort((a, b) => String(b.year).localeCompare(String(a.year))),
    investor: (inv.data || [])[0] || null,
    transactions: (tx.data || []).map(t => restoreFromSupabase('saccoTransactions', t)),
  }
}

// ─── Savings goals ───────────────────────────────────────────
export async function listGoals(memberId) {
  const { data, error } = await supabase.from('savingsGoals').select('*').eq('memberId', memberId).order('createdAt')
  fail(error, 'Could not load plans')
  return data || []
}
export async function addGoal(goal) {
  const { error } = await supabase.from('savingsGoals').insert({ ...goal, createdAt: new Date().toISOString() })
  fail(error, 'Could not save the plan')
}
export async function deleteGoal(id) {
  const { error } = await supabase.from('savingsGoals').delete().eq('id', id)
  fail(error, 'Could not remove the plan')
}

// ─── Chat ────────────────────────────────────────────────────
export async function listMessages(memberId) {
  let q = supabase.from('chatMessages').select('*').order('createdAt', { ascending: true }).limit(2000)
  if (memberId) q = q.eq('memberId', memberId)
  const { data, error } = await q
  fail(error, 'Could not load messages')
  return data || []
}

export async function sendMessage(memberId, sender, body) {
  const text = String(body || '').trim()
  if (!text) return
  const { error } = await supabase.from('chatMessages').insert({
    memberId, sender, body: text,
    readByAdmin: sender === 'admin', readByMember: sender === 'member',
    createdAt: new Date().toISOString(),
  })
  fail(error, 'Message not sent')
}

export async function markChatRead(memberId, reader) {
  const col = reader === 'admin' ? 'readByAdmin' : 'readByMember'
  await supabase.from('chatMessages').update({ [col]: true }).eq('memberId', memberId).eq(col, false)
}

export async function countUnreadForMember(memberId) {
  const { count } = await supabase.from('chatMessages').select('id', { count: 'exact', head: true })
    .eq('memberId', memberId).eq('readByMember', false)
  return count || 0
}

/** Live updates for chat. Returns an unsubscribe function. */
export function subscribeChat(memberId, onChange) {
  const channel = supabase
    .channel(`chat-${memberId || 'all'}-${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', {
      event: '*', schema: 'public', table: 'chatMessages',
      ...(memberId ? { filter: `memberId=eq.${memberId}` } : {}),
    }, onChange)
    .subscribe()
  return () => supabase.removeChannel(channel)
}

// ─── Website media (videos / images / activities) ────────────
export async function listMedia() {
  const { data, error } = await supabase.from('siteMedia').select('*').order('createdAt', { ascending: false })
  if (error) return [] // public page: fall back to built-in content
  return data || []
}
export async function addMedia(item) {
  const { error } = await supabase.from('siteMedia').insert({ ...item, createdAt: new Date().toISOString() })
  fail(error, 'Could not add the item')
}
export async function deleteMedia(id) {
  const { error } = await supabase.from('siteMedia').delete().eq('id', id)
  fail(error, 'Could not delete the item')
}

export function toEmbedUrl(url) {
  const u = String(url || '').trim()
  const yt = u.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/)
  if (yt) return { kind: 'iframe', src: `https://www.youtube.com/embed/${yt[1]}`, thumb: `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg`, portrait: /youtube\.com\/shorts\//.test(u) }
  const fb = /facebook\.com|fb\.watch/.test(u)
  if (fb) return { kind: 'iframe', src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(u)}`, portrait: /\/reel\//.test(u) }
  return { kind: 'video', src: u }
}

// ─── Admin ───────────────────────────────────────────────────
export async function logAction({ action, reason, memberId = null, applicationId = null, memberName = '' }) {
  if (!String(reason || '').trim()) throw new Error('A reason is required for every action.')
  const { error } = await supabase.from('memberActions').insert({
    action, reason: reason.trim(), memberId, applicationId, memberName, createdAt: new Date().toISOString(),
  })
  fail(error, 'Could not record the action')
}

export async function listApplications() {
  const { data, error } = await supabase.from('memberApplications').select('*').order('createdAt', { ascending: false })
  fail(error, 'Could not load applications')
  return data || []
}

export async function updateApplication(id, patch) {
  const { error } = await supabase.from('memberApplications').update(patch).eq('id', id)
  fail(error, 'Could not update the application')
}

export async function listAccounts() {
  const { data, error } = await supabase.from('memberAccounts').select('*').order('createdAt', { ascending: false })
  fail(error, 'Could not load member accounts')
  return data || []
}

export async function createAccount({ memberId, memberName, applicationId = null }) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const accessCode = generateAccessCode()
    const now = new Date().toISOString()
    const { data, error } = await supabase.from('memberAccounts')
      .insert({ memberId, memberName, accessCode, applicationId, status: 'active', createdAt: now, updatedAt: now })
      .select('*').single()
    if (!error) return data
    if (error.code !== '23505' || /memberId/.test(error.message)) fail(error, 'Could not create the access code')
  }
  throw new Error('Could not generate a unique code. Try again.')
}

export async function updateAccount(id, patch) {
  const { error } = await supabase.from('memberAccounts').update({ ...patch, updatedAt: new Date().toISOString() }).eq('id', id)
  fail(error, 'Could not update the account')
}

export async function deleteAccountForMember(memberId) {
  const { error } = await supabase.from('memberAccounts').delete().eq('memberId', memberId)
  fail(error, 'Could not remove the access code')
}

export async function listActions() {
  const { data, error } = await supabase.from('memberActions').select('*').order('createdAt', { ascending: false }).limit(500)
  fail(error, 'Could not load the action log')
  return data || []
}
