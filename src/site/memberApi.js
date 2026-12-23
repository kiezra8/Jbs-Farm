// Data access for the public website, the member portal and the admin's
// Members Portal page. Tables are created by supabase/member_portal_schema.sql.
// The tables are open to signed-in staff only. Visitors and members go through the
// database functions in supabase/lock_tables.sql, which check the member number.
import { supabase } from '../services/supabaseClient'
import { restoreFromSupabase, fetchAllSaccoFromSupabase } from '../services/supabaseSyncEngine'
import { useMemberSession } from './useMemberSession'
import { withOffline, peek, isNetworkError, offlineError } from './offline'

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // no 0/O, 1/I

function fail(error, fallback) {
  if (!error) return
  if (isNetworkError(error)) throw offlineError()
  const missing = error.code === 'PGRST205' || /schema cache|does not exist/i.test(error.message || '')
  if (missing) {
    console.warn('[member portal] Supabase table missing: run supabase/member_portal_schema.sql', error)
    throw new Error('This service is temporarily unavailable. Please try again later.')
  }
  throw new Error(error.message || fallback)
}

const deactivated = (reason) => `This account has been deactivated${reason ? `: ${reason}` : '.'} Please contact the SACCO office.`

async function call(fn, args = {}) {
  const { data, error } = await supabase.rpc(fn, args)
  if (error?.code === 'PGRST202') {
    console.warn('[member portal] database function missing: run supabase/lock_tables.sql', error)
    throw new Error('This service is temporarily unavailable. Please try again later.')
  }
  fail(error, 'Please try again')
  return data
}

// Same, for the member logged in on this device
async function callAsMember(fn, args = {}) {
  const code = useMemberSession.getState().member?.accessCode
  if (!code) throw new Error('Log in with your member number first.')
  const data = await call(fn, { p_code: code, ...args })
  if (data?.error === 'inactive') throw new Error(deactivated(data.reason))
  if (data?.error) throw new Error('Your member number is no longer valid. Please contact the SACCO office.')
  return data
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
// While a member signs up or signs in with email and password, the short-lived login
// must not be closed by the staff check in useAuthStore. This counts those moments.
let memberAuthCount = 0
export const memberAuthBusy = () => memberAuthCount > 0
export async function holdMemberAuth(run) {
  memberAuthCount++
  try { return await run() } finally { memberAuthCount-- }
}

export const cleanEmail = (email) => String(email || '').toLowerCase().trim()

/**
 * Sign up with an email and password. The application is tied to that login, so later the member
 * signs in with the same email and password. An existing member proved by their member code, phone
 * number or a receipt gets in at once; everyone else waits for the SACCO.
 * Returns { account } (null when waiting) and codeWrong when a member code did not match.
 */
export async function signUp(form, { receiptNo = '', receiptAmount = '' } = {}) {
  const email = cleanEmail(form.email)
  const password = String(form.password || '')
  if (!email) throw new Error('Enter your email address.')
  if (password.length < 8) throw new Error('Choose a password of at least 8 characters.')
  const { password: _p, confirm: _c, ...details } = form
  return holdMemberAuth(async () => {
    try {
      let { data, error } = await supabase.auth.signUp({ email, password, options: { data: { kind: 'member' } } })
      if (error && /already (registered|exists)/i.test(error.message)) {
        // Same email and password as before (for example a sign-up that did not finish): carry on
        ;({ data, error } = await supabase.auth.signInWithPassword({ email, password }))
        if (error) throw new Error('This email already has an account. Sign in with it, or use Forgot password.')
      } else if (error) {
        if (/password/i.test(error.message)) throw new Error('Choose a stronger password: at least 8 characters, mixing letters and numbers.')
        if (/email/i.test(error.message)) throw new Error('Enter a valid email address.')
        throw new Error(error.message)
      }
      if (!data?.session) throw new Error('Your account could not be created. Please try again.')
      const res = await call('member_sign_up', { p_form: { ...details, email }, p_receipt: receiptNo, p_amount: receiptAmount })
      return { account: res?.account || null, codeWrong: !!res?.codeWrong }
    } finally {
      await supabase.auth.signOut()
    }
  })
}

// ─── Authenticator app (supabase/authenticator.sql) ─────────────
export const authenticatorStatus = () => callAsMember('member_authenticator')
export const authenticatorStart = () => callAsMember('member_authenticator_start')
export const authenticatorConfirm = (otp) => callAsMember('member_authenticator_confirm', { p_otp: otp })
export const authenticatorRemove = () => callAsMember('member_authenticator_remove')

// Forgot password, without email: the 6-digit code from the member's authenticator app
export async function resetWithAuthenticator(email, otp, password) {
  const data = await call('reset_password_with_authenticator', { p_email: cleanEmail(email), p_otp: String(otp || '').replace(/\D/g, ''), p_password: password })
  if (data?.error) throw new Error('The email or the code is not right. Type the 6 digits your authenticator app shows now.')
}

// Called while signed in with the member's email and password
export async function loginWithPassword() {
  const data = await call('member_login_auth')
  if (data?.error === 'pending') throw new Error("Your application is still waiting for the SACCO's approval. You can sign in once it is approved.")
  if (data?.error === 'declined') throw new Error(`Your application was not approved${data.reason ? `: ${data.reason}` : '.'} Please contact the SACCO office.`)
  if (data?.error === 'inactive') throw new Error(deactivated(data.reason))
  if (data?.error || !data?.account) throw new Error('Incorrect email or password. New here? Sign up first.')
  return data.account
}

export async function checkApplicationStatus(phone) {
  if (phoneKey(phone).length < 9) throw new Error('Enter the phone number you used to sign up.')
  return call('application_status', { p_phone: phone })
}

// ─── Member login & portal ───────────────────────────────────
// Returns { needsLogin, memberName } for a code that has no email and password yet (the member adds
// them before the account opens). A code that already has them is refused by the database.
export async function loginWithCode(code) {
  const data = await call('member_login', { p_code: code })
  if (data.error === 'inactive') throw new Error(deactivated(data.reason))
  if (data.error) throw new Error('That code was not found. Check it and try again, or contact the SACCO office.')
  if (data.needsLogin) return { needsLogin: true, memberName: data.account?.memberName || '' }
  return data.account
}

// After a member code: create the email and password the member signs in with from now on
export async function addLoginToCode(code, email, password) {
  const mail = cleanEmail(email)
  if (!mail) throw new Error('Enter your email address.')
  if (String(password || '').length < 8) throw new Error('Choose a password of at least 8 characters.')
  return holdMemberAuth(async () => {
    try {
      let { data, error } = await supabase.auth.signUp({ email: mail, password, options: { data: { kind: 'member' } } })
      if (error && /already (registered|exists)/i.test(error.message)) {
        ;({ data, error } = await supabase.auth.signInWithPassword({ email: mail, password }))
        if (error) throw new Error('This email already has an account. Use a different email, or its password.')
      } else if (error) {
        if (/password/i.test(error.message)) throw new Error('Choose a stronger password: at least 8 characters, mixing letters and numbers.')
        if (/email/i.test(error.message)) throw new Error('Enter a valid email address.')
        throw new Error(error.message)
      }
      if (!data?.session) throw new Error('Your sign-in could not be created. Please try again.')
      const res = await call('member_add_login', { p_code: code })
      if (res?.error === 'inactive') throw new Error(deactivated(res.reason))
      if (res?.error || !res?.account) throw new Error('That code was not found. Please log in with it again.')
      return res.account
    } finally {
      await supabase.auth.signOut()
    }
  })
}

// ─── Deleting an account (supabase/delete_account.sql) ───────────
// The member logged in on this device
export async function deleteMyAccount() {
  const code = useMemberSession.getState().member?.accessCode
  if (!code) throw new Error('Log in first.')
  const data = await call('member_delete_account', { p_code: code })
  if (!data?.deleted) throw new Error('Your account could not be found. Please contact the SACCO office.')
}

// On the website, with the email and password (works for applications still waiting, too)
export async function deleteAccountWithPassword(email, password) {
  const mail = cleanEmail(email)
  if (!mail) throw new Error('Enter your email address.')
  if (!password) throw new Error('Enter your password.')
  return holdMemberAuth(async () => {
    const { error } = await supabase.auth.signInWithPassword({ email: mail, password })
    if (error) throw new Error(/invalid login credentials/i.test(error.message) ? 'Incorrect email or password.' : error.message)
    try {
      const data = await call('member_delete_login')
      if (!data?.deleted) throw new Error('No member account was found for this email. Please contact the SACCO office.')
    } finally {
      await supabase.auth.signOut()
    }
  })
}

// Is this device's member still allowed in? Returns '' when yes, otherwise what to tell them.
export async function checkSession({ accessCode, memberId }) {
  let data
  try { data = await call('member_login', { p_code: accessCode }) } catch (x) {
    if (/email and password/i.test(x.message)) return 'Your account now signs in with your email and password.'
    throw x
  }
  if (data.needsLogin) return 'Log in with your member code once more and add your email and a password. After that you sign in with them.'
  if (data.error === 'inactive') return deactivated(data.reason)
  if (data.error || data.account.memberId !== memberId) return 'Your access code is no longer valid. Please contact the SACCO office.'
  return ''
}

// "Continue with Google": called while Google's session is still open, so the database
// reads the email from Google itself. It must match the email on an approved application.
export async function loginWithGoogle() {
  const data = await call('member_login_google')
  if (data.error === 'inactive') throw new Error(deactivated(data.reason))
  if (data.error) throw new Error('No member account uses this Google account. Log in with your member code, or sign up.')
  return data.account
}

// Kept on the phone per member, so the app opens offline (see offline.js)
const mine = (what) => `m:${what}:${useMemberSession.getState().member?.memberId || ''}`
const asMember = (what, load) => withOffline(mine(what), load)

// The member's account as last saved on this phone (shown at once while fresh data loads)
export const savedPortalData = () => peek(mine('portal'))?.value || null

const MONTH_KEYS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

// Everything the logged-in member owns, over all their financial years and categories
export const getPortalData = () => asMember('portal', loadPortalData)
async function loadPortalData() {
  const d = await callAsMember('member_portal')
  const member = d.records.find(r => r.id === d.memberId)
  if (!member) return { member: null }
  const of = (rows, id, k) => rows.filter(r => r.memberId === id).reduce((s, r) => s + (Number(r[k]) || 0), 0)
  // One record per financial year (or category sheet), with the member's categories in it
  const records = d.records.map(r => {
    const years = d.yearlySavings.filter(y => y.memberId === r.id)
    return {
      id: r.id, label: r.sheetSource || 'My account',
      category: restoreFromSupabase('saccoMembers', r).category || [],
      year: years.map(y => y.year).filter(Boolean).join(', '),
      paidIn: years.reduce((s, y) => s + (Number(y.total) || MONTH_KEYS.reduce((m, k) => m + (Number(y[k]) || 0), 0)), 0), // monthly payments of that year
      shares: of(d.shares, r.id, 'shareCount'), savings: of(d.savings, r.id, 'savingAmount'), admin: Number(r.admin) || 0,
    }
  })
  const sum = (rows, k) => rows.reduce((s, r) => s + (Number(r[k]) || 0), 0)
  const first = (k) => member[k] || d.records.find(r => r[k])?.[k] || ''
  return {
    member: { ...restoreFromSupabase('saccoMembers', member), photo: first('photo'), phone: first('phone') },
    records,
    shareCount: sum(records, 'shares'),
    savingsBalance: sum(records, 'savings'),
    mandatory: sum(d.records, 'mandatory'),
    withdrawable: sum(d.records, 'withdrawable'),
    canWithdraw: Number(d.canWithdraw) || 0, // less withdrawals already ordered
    orders: (d.orders || []).reverse(),
    yearlySavings: d.yearlySavings.sort((a, b) => String(b.year).localeCompare(String(a.year))),
    investments: d.investments.sort((a, b) => String(a.investmentPhase).localeCompare(String(b.investmentPhase))),
    transactions: d.transactions.map(t => restoreFromSupabase('saccoTransactions', t)),
  }
}

// ─── Savings goals (the logged-in member's own) ──────────────
export const listGoals = () => asMember('goals', async () => (await callAsMember('member_goals')).rows)
export const addGoal = ({ title, targetAmount, targetDate }) =>
  callAsMember('member_goal_add', { p_title: title, p_amount: targetAmount, p_date: targetDate })
export const deleteGoal = (id) => callAsMember('member_goal_delete', { p_id: id })

// ─── Chat: member side ───────────────────────────────────────
export const getMyChat = () => asMember('chat', () => callAsMember('member_chat')) // { rows, orders }
export const sendMyMessage = (body) => callAsMember('member_chat_send', { p_body: body })
export const markMyChatRead = () => callAsMember('member_chat_read')

// Voice notes (supabase/chat_voice.sql): the sound is fetched only when someone presses play
const blobToBase64 = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader()
  r.onload = () => resolve(String(r.result).split(',')[1] || '')
  r.onerror = () => reject(new Error('The voice note could not be read.'))
  r.readAsDataURL(blob)
})
const cleanMime = (blob) => (blob.type || 'audio/webm').split(';')[0]
export async function sendMyVoice(blob, seconds) {
  await callAsMember('member_chat_send_voice', { p_audio: await blobToBase64(blob), p_mime: cleanMime(blob), p_seconds: Math.round(seconds) })
}
export async function getMyVoice(id) {
  const v = await callAsMember('member_chat_voice', { p_id: id })
  return `data:${v.mime};base64,${v.data}`
}
export const countMyUnread = () => asMember('unread', async () => (await callAsMember('member_chat_unread')).count)

// Deposits, withdrawals and shares ordered in the chat (rules are in the database functions)
export const placeOrder = (order) => callAsMember('member_order_place', { p_order: order })
export const stepOrder = (id, step, tid = '') => callAsMember('member_order_step', { p_id: id, p_step: step, p_tid: tid })

// ─── Orders: admin side ──────────────────────────────────────
export async function listOrders() {
  const { data, error } = await supabase.from('memberOrders').select('*').order('createdAt', { ascending: false }).limit(1000)
  fail(error, 'Could not load the orders')
  return data || []
}
export const orderAccount = (id) => call('order_account', { p_id: id })
export const orderPayTo = (id, details) => call('order_pay_to', { p_id: id, p_details: details })
export const orderReject = (id, reason) => call('order_reject', { p_id: id, p_reason: reason })
export async function orderConfirm(id, { reason, record, free, ref }) {
  await call('order_confirm', { p_id: id, p_reason: reason, p_record: record || null, p_free: free || 0, p_ref: ref || '' })
  fetchAllSaccoFromSupabase() // the balances on this device follow
}

// ─── Chat: admin side ────────────────────────────────────────
export async function listMessages(memberId) {
  let q = supabase.from('chatMessages').select('*').order('createdAt', { ascending: false }).limit(1000)
  if (memberId) q = q.eq('memberId', memberId)
  const { data, error } = await q
  fail(error, 'Could not load messages')
  return (data || []).reverse()
}

export async function sendMessage(memberId, body) {
  const text = String(body || '').trim()
  if (!text) return
  const { error } = await supabase.from('chatMessages').insert({
    memberId, sender: 'admin', body: text, readByAdmin: true, readByMember: false, createdAt: new Date().toISOString(),
  })
  fail(error, 'Message not sent')
}

export async function sendVoice(memberId, blob, seconds) {
  const { data: v, error } = await supabase.from('chatVoice')
    .insert({ memberId, mime: cleanMime(blob), data: await blobToBase64(blob) }).select('id').single()
  fail(error, 'Voice note not sent')
  const { error: e2 } = await supabase.from('chatMessages').insert({
    memberId, sender: 'admin', body: 'Voice note', voiceId: v.id, voiceSeconds: Math.max(1, Math.round(seconds)),
    readByAdmin: true, readByMember: false, createdAt: new Date().toISOString(),
  })
  fail(e2, 'Voice note not sent')
}
export async function getVoice(id) {
  const { data, error } = await supabase.from('chatVoice').select('mime, data').eq('id', id).single()
  fail(error, 'The voice note could not be loaded')
  return `data:${data.mime};base64,${data.data}`
}

export async function markChatRead(memberId) {
  await supabase.from('chatMessages').update({ readByAdmin: true }).eq('memberId', memberId).eq('readByAdmin', false)
}

/** Live updates for the admin's chat. Returns an unsubscribe function. */
export function subscribeChat(onChange) {
  const channel = supabase
    .channel(`chat-${Math.random().toString(36).slice(2, 8)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'chatMessages' }, onChange)
    .subscribe()
  return () => supabase.removeChannel(channel)
}

// ─── Website media (videos / images / activities) ────────────
export async function listMedia() {
  try {
    return await withOffline('siteMedia', async () => {
      const { data, error } = await supabase.from('siteMedia').select('*').order('createdAt', { ascending: false })
      if (error) throw error
      return data || []
    })
  } catch { return [] } // public page: fall back to built-in content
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
