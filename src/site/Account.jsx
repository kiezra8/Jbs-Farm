import { useEffect, useState } from 'react'
import { useSearchParams, useNavigate, Link } from 'react-router-dom'
import { UserPlus, KeyRound, Search, Camera, ArrowLeft, Loader2, CheckCircle2, LogIn, LayoutDashboard, MessageCircle, LogOut, UserCheck } from 'lucide-react'
import { useAuthStore } from '../store/useAuthStore'
import { useMemberSession } from './useMemberSession'
import { signUp, loginWithCode, addLoginToCode, checkApplicationStatus, resetWithAuthenticator } from './memberApi'
import { compressImage } from './imageUtils'
import MemberPortal from './MemberPortal'
import { supabase } from '../services/supabaseClient'
import { isNativeApp } from '../native'

// "Continue with Google" is switched off for now: set to true to show it again
const GOOGLE_SIGN_IN = false

function PhotoPicker({ label, value, onChange, required }) {
  const [err, setErr] = useState('')
  const pick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try { onChange(await compressImage(file)); setErr('') } catch (x) { setErr(x.message) }
  }
  return (
    <div>
      <span className="s-label">{label}{required && ' *'}</span>
      <label className="flex items-center gap-3" style={{ cursor: 'pointer' }}>
        <span className="s-photo">
          {value ? <img src={value} alt={label} /> : <Camera size={28} className="s-muted" />}
        </span>
        <span className="s-muted" style={{ fontSize: 13 }}>
          {value ? 'Tap to change photo' : 'Tap to take or choose a clear photo of the face'}
          {err && <span className="s-red" style={{ display: 'block' }}>{err}</span>}
        </span>
        <input type="file" accept="image/*" onChange={pick} style={{ display: 'none' }} />
      </label>
    </div>
  )
}

const Field = ({ label, required, children }) => (
  <div><span className="s-label">{label}{required && ' *'}</span>{children}</div>
)

// Date of birth typed as numbers: "15081990" shows as 15/08/1990, with the number keypad on phones.
// The form keeps it as 1990-08-15 once it is a real date, or the typed text until then.
const isoDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '')
function DobInput({ value, onChange }) {
  const [text, setText] = useState(() => (isoDate(value) ? value.split('-').reverse().join('/') : value || ''))
  const type = (e) => {
    const d = e.target.value.replace(/\D/g, '').slice(0, 8)
    const shown = d.slice(0, 2) + (d.length > 2 ? '/' + d.slice(2, 4) : '') + (d.length > 4 ? '/' + d.slice(4) : '')
    setText(shown)
    if (!d) return onChange('')
    if (d.length < 8) return onChange(shown)
    const [day, month, year] = [+d.slice(0, 2), +d.slice(2, 4), +d.slice(4)]
    const when = new Date(Date.UTC(year, month - 1, day))
    const real = when.getUTCFullYear() === year && when.getUTCMonth() === month - 1 && when.getUTCDate() === day
    onChange(real && year >= 1900 && when <= new Date() ? `${d.slice(4)}-${d.slice(2, 4)}-${d.slice(0, 2)}` : shown)
  }
  return <input className="s-input" inputMode="numeric" autoComplete="bday" placeholder="DD/MM/YYYY" value={text} onChange={type} maxLength={10} />
}

function BackButton({ onClick }) {
  return <button type="button" onClick={onClick} className="s-btn s-btn-ghost" style={{ padding: '7px 12px', marginBottom: 14 }}><ArrowLeft size={16} /> Back</button>
}

const EMPTY = {
  password: '', confirm: '', accessCode: '',
  fullName: '', phone: '', email: '', nin: '', dateOfBirth: '', gender: '', address: '', occupation: '', photo: '',
  nokName: '', nokPhone: '', nokRelationship: '', nokNin: '', nokPhoto: '',
}

function SignUp({ onBack, onDone }) {
  const [f, setF] = useState(EMPTY)
  const [existing, setExisting] = useState(null) // already in the SACCO? true / false
  const [receiptNo, setReceiptNo] = useState('')
  const [receiptAmount, setReceiptAmount] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF(s => ({ ...s, [k]: e.target ? e.target.value : e }))

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (existing === null) return setError('Tell us whether you are already a member of the SACCO.')
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return setError('Enter a valid email address. You will sign in with it.')
    if (f.password.length < 8) return setError('Choose a password of at least 8 characters.')
    if (f.password !== f.confirm) return setError('The two passwords are not the same.')
    if (!f.photo) return setError('Please add your photo.')
    if (!f.nokPhoto) return setError("Please add your next of kin's photo.")
    if (f.phone.replace(/\D/g, '').length < 9) return setError('Enter a valid phone number.')
    if (f.dateOfBirth && !isoDate(f.dateOfBirth)) return setError('Enter your date of birth as day, month and year, for example 15/08/1990.')
    setBusy(true)
    const form = { ...f, existing, accessCode: existing ? f.accessCode.trim() : '' }
    try { onDone(await signUp(form, existing ? { receiptNo, receiptAmount } : {})) } catch (x) { setError(x.message) } finally { setBusy(false) }
  }

  return (
    <form onSubmit={submit}>
      <BackButton onClick={onBack} />
      <div className="s-h2">Become a member</div>
      <p className="s-muted" style={{ fontSize: 14, marginTop: 4 }}>Sign up once with your email and a password. After that you sign in with them, no code to remember. Existing members get in as soon as their details are confirmed; new members wait for the SACCO's approval.</p>

      <div className="s-card" style={{ padding: 16, marginTop: 16 }}>
        <div className="s-ink" style={{ fontWeight: 700, marginBottom: 10 }}>Are you already a member of the SACCO?</div>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" aria-pressed={existing === true} className={`s-btn ${existing === true ? 's-btn-primary' : 's-btn-ghost'}`} onClick={() => setExisting(true)}>Yes, I am</button>
          <button type="button" aria-pressed={existing === false} className={`s-btn ${existing === false ? 's-btn-primary' : 's-btn-ghost'}`} onClick={() => setExisting(false)}>No, I am new</button>
        </div>
        {existing && (
          <>
            <p className="s-muted" style={{ fontSize: 13.5, margin: '12px 0' }}>Use the names and phone number the SACCO has for you. If you have a member code, enter it. If not, add one of your payment receipts so we can confirm it is you.</p>
            <Field label="Member code, if you have one"><input className="s-input s-code-input" value={f.accessCode} onChange={set('accessCode')} placeholder="JBS-XXXXXX" autoComplete="off" /></Field>
            <div className="grid gap-3 grid-cols-2" style={{ marginTop: 12 }}>
              <Field label="Receipt number"><input inputMode="numeric" aria-label="Receipt number" className="s-input" value={receiptNo} onChange={e => setReceiptNo(e.target.value)} /></Field>
              <Field label="Amount on it (UGX)"><input inputMode="numeric" aria-label="Amount on the receipt" className="s-input" value={receiptAmount} onChange={e => setReceiptAmount(e.target.value)} /></Field>
            </div>
          </>
        )}
      </div>

      <div className="s-card" style={{ padding: 16, marginTop: 14 }}>
        <div className="s-kicker" style={{ marginBottom: 12 }}>How you will sign in</div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="md:col-span-2"><Field label="Email" required><input required type="email" className="s-input" value={f.email} onChange={set('email')} autoComplete="email" /></Field></div>
          <Field label="Password (8+ characters)" required><input required type="password" className="s-input" value={f.password} onChange={set('password')} autoComplete="new-password" minLength={8} /></Field>
          <Field label="Type the password again" required><input required type="password" className="s-input" value={f.confirm} onChange={set('confirm')} autoComplete="new-password" minLength={8} /></Field>
        </div>
      </div>

      <div className="s-card" style={{ padding: 16, marginTop: 14 }}>
        <div className="s-kicker" style={{ marginBottom: 12 }}>Your details</div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="md:col-span-2"><PhotoPicker label="Your photo" value={f.photo} onChange={set('photo')} required /></div>
          <Field label="Full name" required><input required className="s-input" value={f.fullName} onChange={set('fullName')} autoComplete="name" /></Field>
          <Field label="Phone number" required><input required type="tel" className="s-input" value={f.phone} onChange={set('phone')} placeholder="07XX XXX XXX" autoComplete="tel" /></Field>
          <Field label="National ID (NIN)"><input className="s-input" value={f.nin} onChange={set('nin')} /></Field>
          <Field label="Date of birth"><DobInput value={f.dateOfBirth} onChange={set('dateOfBirth')} /></Field>
          <Field label="Gender">
            <select className="s-input" value={f.gender} onChange={set('gender')}>
              <option value="">Select</option><option>Female</option><option>Male</option>
            </select>
          </Field>
          <Field label="Address / village"><input className="s-input" value={f.address} onChange={set('address')} /></Field>
          <Field label="Occupation"><input className="s-input" value={f.occupation} onChange={set('occupation')} /></Field>
        </div>
      </div>

      <div className="s-card" style={{ padding: 16, marginTop: 14 }}>
        <div className="s-kicker" style={{ marginBottom: 12 }}>Next of kin</div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="md:col-span-2"><PhotoPicker label="Next of kin photo" value={f.nokPhoto} onChange={set('nokPhoto')} required /></div>
          <Field label="Full name" required><input required className="s-input" value={f.nokName} onChange={set('nokName')} /></Field>
          <Field label="Phone number" required><input required type="tel" className="s-input" value={f.nokPhone} onChange={set('nokPhone')} /></Field>
          <Field label="Relationship" required><input required className="s-input" value={f.nokRelationship} onChange={set('nokRelationship')} placeholder="e.g. Spouse, Son, Sister" /></Field>
          <Field label="National ID (NIN)"><input className="s-input" value={f.nokNin} onChange={set('nokNin')} /></Field>
        </div>
      </div>

      {error && <div className="s-alert s-alert-error" style={{ marginTop: 14 }}>{error}</div>}
      <button className="s-btn s-btn-primary" style={{ width: '100%', marginTop: 16, padding: 14 }} disabled={busy}>
        {busy ? <Loader2 size={18} className="s-spin" /> : <UserPlus size={18} />} {existing ? 'Create my account' : 'Submit application'}
      </button>
    </form>
  )
}

// After a member code that has no email login yet: the member must add one before going in
function AddLogin({ pending, onCancel }) {
  const { login } = useMemberSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault(); setError('')
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email address.')
    if (password.length < 8) return setError('Choose a password of at least 8 characters.')
    if (password !== confirm) return setError('The two passwords are not the same.')
    setBusy(true)
    try { login(await addLoginToCode(pending.code, email, password)) } catch (x) { setError(x.message) } finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit} style={{ maxWidth: 440, margin: '0 auto' }}>
      <div className="s-h2">Welcome{pending.memberName ? `, ${pending.memberName}` : ''}</div>
      <p className="s-muted" style={{ fontSize: 14, marginTop: 4 }}>Add your email and a password to open your account. From now on you sign in with them; your member code alone will no longer work.</p>
      <div className="s-card" style={{ padding: 18, marginTop: 16 }}>
        <span className="s-label">Email</span>
        <input type="email" className="s-input" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required />
        <span className="s-label" style={{ marginTop: 12, display: 'block' }}>Password (8+ characters)</span>
        <input type="password" className="s-input" value={password} onChange={e => setPassword(e.target.value)} autoComplete="new-password" required />
        <span className="s-label" style={{ marginTop: 12, display: 'block' }}>Type the password again</span>
        <input type="password" className="s-input" value={confirm} onChange={e => setConfirm(e.target.value)} autoComplete="new-password" required />
        {error && <div className="s-alert s-alert-error" style={{ marginTop: 12 }}>{error}</div>}
        <button className="s-btn s-btn-primary" style={{ width: '100%', marginTop: 14, padding: 14 }} disabled={busy}>
          {busy ? <Loader2 size={18} className="s-spin" /> : <LogIn size={18} />} Save and open my account
        </button>
        <button type="button" className="s-link" style={{ background: 'none', border: 0, cursor: 'pointer', marginTop: 12, display: 'block', marginInline: 'auto' }} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}

function CodeLogin({ onBack, onNeedsLogin }) {
  const { login, notice, clearNotice } = useMemberSession()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError(''); clearNotice()
    try { const r = await loginWithCode(code); if (r.needsLogin) onNeedsLogin({ code, memberName: r.memberName }); else login(r) } catch (x) { setError(x.message) } finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit} style={{ maxWidth: 440, margin: '0 auto' }}>
      <BackButton onClick={onBack} />
      <div className="s-h2">Member login</div>
      <p className="s-muted" style={{ fontSize: 14, marginTop: 4 }}>Enter the member code the SACCO gave you.</p>
      <div className="s-card" style={{ padding: 18, marginTop: 16 }}>
        <span className="s-label">Member code</span>
        <input className="s-input s-code-input" value={code} onChange={e => setCode(e.target.value)} placeholder="JBS-XXXXXX" autoFocus autoComplete="one-time-code" />
        {(error || notice) && <div className="s-alert s-alert-error" style={{ marginTop: 12 }}>{error || notice}</div>}
        <button className="s-btn s-btn-primary" style={{ width: '100%', marginTop: 14 }} disabled={busy || code.trim().length < 6}>
          {busy ? <Loader2 size={18} className="s-spin" /> : <KeyRound size={18} />} Log in
        </button>
      </div>
    </form>
  )
}

function StatusCheck({ onBack }) {
  const [phone, setPhone] = useState('')
  const [result, setResult] = useState(undefined)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    try { setResult(await checkApplicationStatus(phone)) } catch (x) { setError(x.message) } finally { setBusy(false) }
  }
  const pill = { pending: 's-pill-amber', approved: 's-pill-green', declined: 's-pill-red' }
  return (
    <form onSubmit={submit} style={{ maxWidth: 440, margin: '0 auto' }}>
      <BackButton onClick={onBack} />
      <div className="s-h2">Application status</div>
      <div className="s-card" style={{ padding: 18, marginTop: 16 }}>
        <span className="s-label">Phone number used to sign up</span>
        <input type="tel" className="s-input" value={phone} onChange={e => setPhone(e.target.value)} placeholder="07XX XXX XXX" />
        <button className="s-btn s-btn-primary" style={{ width: '100%', marginTop: 12 }} disabled={busy}>
          {busy ? <Loader2 size={18} className="s-spin" /> : <Search size={18} />} Check
        </button>
        {error && <div className="s-alert s-alert-error" style={{ marginTop: 12 }}>{error}</div>}
        {result === null && <div className="s-alert s-alert-warn" style={{ marginTop: 12 }}>No application was found for that number.</div>}
        {result && (
          <div style={{ marginTop: 14 }}>
            <span className={`s-pill ${pill[result.status]}`}>{result.status.toUpperCase()}</span>
            <p className="s-ink" style={{ fontSize: 14, marginTop: 8 }}>
              {result.status === 'pending' && 'Your application is waiting for the SACCO to review it.'}
              {result.status === 'approved' && 'Your application was approved. The SACCO will give you your member code — then log in with it.'}
              {result.status === 'declined' && 'Your application was declined.'}
            </p>
            {result.status === 'declined' && result.decisionReason && <p className="s-muted" style={{ fontSize: 13.5, marginTop: 4 }}>Reason: {result.decisionReason}</p>}
          </div>
        )}
      </div>
    </form>
  )
}

// Opened from the "reset your password" email (or a link that no longer works)
function ResetPassword() {
  const navigate = useNavigate()
  const [, setParams] = useSearchParams()
  const { passwordRecovery, linkError, clearLinkError, setNewPassword, sendPasswordReset } = useAuthStore()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  const [expired, setExpired] = useState(!!linkError && !passwordRecovery)

  const save = async (e) => {
    e.preventDefault(); setError('')
    if (password.length < 8) return setError('Choose a password of at least 8 characters.')
    if (password !== confirm) return setError('The two passwords are not the same.')
    setBusy(true)
    try {
      const who = await setNewPassword(password)
      if (who === 'staff') navigate('/dashboard', { replace: true })
      else setParams({ reset: '1' }, { replace: true }) // back to sign-in, with "Your new password is saved"
    } catch (x) {
      setError(x.message)
      if (/expired/i.test(x.message)) setExpired(true)
    } finally { setBusy(false) }
  }
  const resend = async (e) => {
    e.preventDefault(); setError(''); setInfo('')
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter your email address.')
    setBusy(true)
    try { await sendPasswordReset(email, '/account'); setInfo('We sent a new link to ' + email.trim() + '. Open it to choose your password.') }
    catch (x) { setError(x.message) } finally { setBusy(false) }
  }

  if (expired) return (
    <form onSubmit={resend} className="s-card" style={{ padding: 18, maxWidth: 440, margin: '0 auto' }}>
      <h1 className="s-h2">Reset your password</h1>
      <p className="s-muted" style={{ fontSize: 14, margin: '6px 0 14px' }}>This link has expired or was already used. Enter your email and we will send you a new one.</p>
      <span className="s-label">Email</span>
      <input type="email" className="s-input" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required />
      {error && <div className="s-alert s-alert-error" style={{ marginTop: 12 }}>{error}</div>}
      {info && <div className="s-alert s-alert-ok" style={{ marginTop: 12 }}>{info}</div>}
      <button className="s-btn s-btn-primary" style={{ width: '100%', marginTop: 14, padding: 14 }} disabled={busy}>
        {busy ? <Loader2 size={18} className="s-spin" /> : <KeyRound size={18} />} Send me a new link
      </button>
      <button type="button" className="s-link" style={{ background: 'none', border: 0, cursor: 'pointer', marginTop: 12, display: 'block', marginInline: 'auto' }}
        onClick={() => { clearLinkError(); useAuthStore.setState({ passwordRecovery: false }) }}>Back to sign in</button>
    </form>
  )

  return (
    <form onSubmit={save} className="s-card" style={{ padding: 18, maxWidth: 440, margin: '0 auto' }}>
      <h1 className="s-h2">Choose a new password</h1>
      <p className="s-muted" style={{ fontSize: 14, margin: '6px 0 14px' }}>You will sign in with your email and this password.</p>
      <span className="s-label">New password (8+ characters)</span>
      <input type="password" className="s-input" value={password} onChange={e => setPassword(e.target.value)} autoComplete="new-password" required />
      <span className="s-label" style={{ marginTop: 12, display: 'block' }}>Type it again</span>
      <input type="password" className="s-input" value={confirm} onChange={e => setConfirm(e.target.value)} autoComplete="new-password" required />
      {error && <div className="s-alert s-alert-error" style={{ marginTop: 12 }}>{error}</div>}
      <button className="s-btn s-btn-primary" style={{ width: '100%', marginTop: 14, padding: 14 }} disabled={busy}>
        {busy ? <Loader2 size={18} className="s-spin" /> : <KeyRound size={18} />} Save my new password
      </button>
    </form>
  )
}

// A link from an email opens in the email app's own browser, not in the installed app.
// After a password reset there, send the member back to the app instead of signing in in that browser.
const ANDROID_APP = 'com.jbsteam100'
const outsideAndroidApp = () => typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent) && !isNativeApp() &&
  !window.matchMedia?.('(display-mode: standalone)').matches && !document.referrer.startsWith('android-app://')
// Opens the installed app (or this page, when the app is not installed)
const appLink = (path) => `intent:#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=${ANDROID_APP};` +
  `S.browser_fallback_url=${encodeURIComponent(window.location.origin + path)};end`

function BackToApp({ onStay }) {
  return (
    <div className="s-card" style={{ padding: 24, textAlign: 'center', maxWidth: 440, margin: '0 auto' }}>
      <CheckCircle2 size={44} className="s-green" style={{ margin: '0 auto' }} />
      <div className="s-h2" style={{ marginTop: 10 }}>Your new password is saved</div>
      <p className="s-muted" style={{ fontSize: 14, marginTop: 6 }}>Go back to the JB's Team 100 app and sign in there with your email and new password.</p>
      <a href={appLink('/account')} className="s-btn s-btn-primary" style={{ width: '100%', marginTop: 16, padding: 14 }}><LogIn size={18} /> Open the app</a>
      <button type="button" className="s-link" style={{ background: 'none', border: 0, cursor: 'pointer', marginTop: 12, display: 'block', marginInline: 'auto' }} onClick={onStay}>No app? Sign in here instead</button>
    </div>
  )
}

function SignInPage({ onSignUp, onStatus, notice, onNeedsLogin }) {
  const [params, setParams] = useSearchParams()
  const { signIn, signInWithGoogle, sendPasswordReset, isAuthenticated, googleLogin, clearGoogleLogin } = useAuthStore()
  const { login, clearNotice } = useMemberSession()
  const [googleBusy, setGoogleBusy] = useState(params.get('google') === '1')
  const [googleError, setGoogleError] = useState('')

  // Back from Google: the admin goes to the system, a member to their portal
  useEffect(() => {
    if (params.get('google') !== '1') return
    if (isAuthenticated) { setParams({}, { replace: true }); return } // the admin's Account view takes over
    if (googleLogin) {
      clearGoogleLogin()
      setParams({}, { replace: true })
      if (googleLogin.account) login(googleLogin.account)
      else { setGoogleError(googleLogin.error); setGoogleBusy(false) }
      return
    }
    // Nothing came back (cancelled or failed): stop waiting after a moment
    const t = setTimeout(() => { setGoogleBusy(false); setParams({}, { replace: true }) }, 8000)
    return () => clearTimeout(t)
  }, [params, isAuthenticated, googleLogin])

  const continueWithGoogle = async () => {
    setGoogleBusy(true); setGoogleError('')
    try { await signInWithGoogle() } catch (x) { setGoogleError('Google sign-in is not available right now.'); setGoogleBusy(false) }
  }
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [showCode, setShowCode] = useState(false)
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState('')
  const [codeBusy, setCodeBusy] = useState(false)

  const [info, setInfo] = useState('')
  useEffect(() => { if (params.get('reset') === '1') setInfo('Your new password is saved. Sign in with it.') }, [params])
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError(''); setInfo('')
    try {
      await signIn(email, password) // staff: the Account view takes over; a member: their account opens
    } catch (x) {
      setError(x.message || 'Sign-in failed. Please try again.')
    } finally { setBusy(false) }
  }

  const [forgotOpen, setForgotOpen] = useState(false)
  const [appReset, setAppReset] = useState(false)
  const [otp, setOtp] = useState('')
  const [newPw, setNewPw] = useState('')
  const [newPw2, setNewPw2] = useState('')
  const [appError, setAppError] = useState('')
  const resetWithApp = async (e) => {
    e.preventDefault(); setAppError('')
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setAppError('Type your email address above.')
    if (newPw.length < 8) return setAppError('Choose a password of at least 8 characters.')
    if (newPw !== newPw2) return setAppError('The two passwords are not the same.')
    setBusy(true)
    try { await resetWithAuthenticator(email, otp, newPw); await signIn(email, newPw) } // their account opens
    catch (x) { setAppError(x.message) } finally { setBusy(false) }
  }
  const forgot = async () => {
    setError(''); setInfo('')
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Type your email address above, then press Forgot password.')
    try { await sendPasswordReset(email, '/account'); setInfo('We sent a link to ' + email.trim() + '. Open it to choose a new password.') } catch (x) { setError(x.message) }
  }

  const submitCode = async (e) => {
    e.preventDefault()
    setCodeBusy(true); setCodeError(''); clearNotice()
    try { const r = await loginWithCode(code); if (r.needsLogin) onNeedsLogin({ code, memberName: r.memberName }); else login(r) } catch (x) { setCodeError(x.message) } finally { setCodeBusy(false) }
  }

  const [stayHere, setStayHere] = useState(false)
  if (params.get('reset') === '1' && !stayHere && outsideAndroidApp()) return <BackToApp onStay={() => setStayHere(true)} />

  return (
    <div style={{ maxWidth: 440, margin: '0 auto' }}>
      <h1 className="s-h2">Sign in</h1>
      <form onSubmit={submit} className="s-card" style={{ padding: 18, marginTop: 14 }}>
        <span className="s-label">Email</span>
        <input type="email" className="s-input" value={email} onChange={e => setEmail(e.target.value)} autoComplete="off" required />
        <span className="s-label" style={{ marginTop: 12, display: 'block' }}>Password</span>
        <input type="password" className="s-input" value={password} onChange={e => setPassword(e.target.value)} autoComplete="off" required />
        {error && <div className="s-alert s-alert-error" style={{ marginTop: 12 }}>{error}</div>}
        {info && <div className="s-alert s-alert-ok" style={{ marginTop: 12 }}>{info}</div>}
        <button className="s-btn s-btn-primary" style={{ width: '100%', marginTop: 14, padding: 14 }} disabled={busy}>
          {busy ? <Loader2 size={18} className="s-spin" /> : <LogIn size={18} />} Sign in
        </button>
        <button type="button" className="s-link" style={{ background: 'none', border: 0, cursor: 'pointer', marginTop: 12, display: 'block', marginInline: 'auto' }} onClick={() => { setForgotOpen(v => !v); setAppReset(false); setError(''); setInfo('') }} aria-expanded={forgotOpen}>Forgot password?</button>
        {forgotOpen && !appReset && (
          <div className="grid gap-2" style={{ marginTop: 10 }}>
            <button type="button" className="s-btn s-btn-ghost" onClick={() => { setAppReset(true); setError(''); setInfo('') }}><KeyRound size={16} /> Use my authenticator app</button>
            <button type="button" className="s-btn s-btn-ghost" onClick={forgot}>Email me a link</button>
          </div>
        )}
      </form>

      {forgotOpen && appReset && (
        <form onSubmit={resetWithApp} className="s-card" style={{ padding: 18, marginTop: 12 }}>
          <div className="s-ink" style={{ fontWeight: 700 }}>Reset with your authenticator app</div>
          <p className="s-muted" style={{ fontSize: 13.5, margin: '4px 0 10px' }}>Type your email in the box above, then the 6-digit code your app shows and a new password.</p>
          <span className="s-label">Code from the app</span>
          <input className="s-input" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, ''))} placeholder="123456" required />
          <span className="s-label" style={{ marginTop: 12, display: 'block' }}>New password (8+ characters)</span>
          <input type="password" className="s-input" value={newPw} onChange={e => setNewPw(e.target.value)} autoComplete="new-password" required />
          <span className="s-label" style={{ marginTop: 12, display: 'block' }}>Type it again</span>
          <input type="password" className="s-input" value={newPw2} onChange={e => setNewPw2(e.target.value)} autoComplete="new-password" required />
          {appError && <div className="s-alert s-alert-error" style={{ marginTop: 12 }}>{appError}</div>}
          <button className="s-btn s-btn-primary" style={{ width: '100%', marginTop: 14, padding: 14 }} disabled={busy || otp.length !== 6}>
            {busy ? <Loader2 size={18} className="s-spin" /> : <KeyRound size={18} />} Save and sign in
          </button>
          <button type="button" className="s-link" style={{ background: 'none', border: 0, cursor: 'pointer', marginTop: 10, display: 'block', marginInline: 'auto' }} onClick={() => setAppReset(false)}>Back</button>
        </form>
      )}

      {GOOGLE_SIGN_IN && <>
      <button type="button" className="s-btn s-btn-ghost s-google-btn" style={{ width: '100%', padding: 14, marginTop: 12 }} onClick={continueWithGoogle} disabled={googleBusy}>
        {googleBusy ? <Loader2 size={18} className="s-spin" /> : (
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>
            <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/>
          </svg>
        )} Continue with Google
      </button>
      {googleError && <div className="s-alert s-alert-error" style={{ marginTop: 12 }}>{googleError}</div>}
      </>}

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '20px 0 14px' }}>
        <span style={{ flex: 1, height: 1, background: 'var(--s-line, #e5e7eb)' }} />
        <span className="s-muted" style={{ fontSize: 13 }}>or</span>
        <span style={{ flex: 1, height: 1, background: 'var(--s-line, #e5e7eb)' }} />
      </div>

      <div className="grid gap-3">
        <button type="button" className="s-btn s-btn-ghost" style={{ width: '100%', padding: 14 }} onClick={onSignUp}>
          <UserPlus size={18} /> Sign up
        </button>
        <button type="button" className="s-btn s-btn-ghost" style={{ width: '100%', padding: 14 }} onClick={() => setShowCode(v => !v)} aria-expanded={showCode}>
          <KeyRound size={18} /> Member's code
        </button>
      </div>

      {showCode && (
        <form onSubmit={submitCode} className="s-card" style={{ padding: 18, marginTop: 12 }}>
          <span className="s-label">Member code</span>
          <input className="s-input s-code-input" value={code} onChange={e => setCode(e.target.value)} placeholder="JBS-XXXXXX" autoFocus autoComplete="one-time-code" />
          {(codeError || notice) && <div className="s-alert s-alert-error" style={{ marginTop: 12 }}>{codeError || notice}</div>}
          <button className="s-btn s-btn-primary" style={{ width: '100%', marginTop: 14 }} disabled={codeBusy || code.trim().length < 6}>
            {codeBusy ? <Loader2 size={18} className="s-spin" /> : <KeyRound size={18} />} Log in
          </button>
        </form>
      )}

      <button className="s-link" style={{ background: 'none', border: 0, cursor: 'pointer', marginTop: 18, display: 'block', marginInline: 'auto' }} onClick={onStatus}>Check my application status</button>
    </div>
  )
}

function AdminAccount() {
  const navigate = useNavigate()
  const { logout, user } = useAuthStore()
  const [pending, setPending] = useState(0)
  useEffect(() => {
    supabase.from('memberApplications').select('id', { count: 'exact', head: true }).eq('status', 'pending')
      .then(({ count }) => setPending(count || 0), () => {})
  }, [])
  const row = { padding: 16, display: 'flex', alignItems: 'center', gap: 14, textDecoration: 'none' }
  const iconBox = (bg) => ({ width: 44, height: 44, borderRadius: 13, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 })
  return (
    <div style={{ maxWidth: 440, margin: '0 auto' }}>
      <h1 className="s-h2">Account</h1>
      <div className="s-muted" style={{ fontSize: 14, marginTop: 2 }}>{user?.name || 'Staff'}</div>
      <div className="grid gap-3" style={{ marginTop: 16 }}>
        <Link to="/dashboard" className="s-card" style={row}>
          <span style={iconBox('var(--s-green-100)')}><LayoutDashboard size={21} className="s-green" /></span>
          <span className="s-ink" style={{ fontWeight: 700, fontSize: 16 }}>Open the system</span>
        </Link>
        <Link to="/member-portal" className="s-card" style={row}>
          <span style={iconBox('var(--s-brown-100)')}><UserCheck size={21} className="s-brown" /></span>
          <span className="s-ink" style={{ fontWeight: 700, fontSize: 16, flex: 1 }}>Member management</span>
          {pending > 0 && <span style={{ minWidth: 22, height: 22, padding: '0 7px', borderRadius: 11, background: '#f59e0b', color: '#fff', fontSize: 12, lineHeight: '22px', textAlign: 'center' }}>{pending}</span>}
        </Link>
        <Link to="/chat" className="s-card" style={row}>
          <span style={iconBox('var(--s-green-100)')}><MessageCircle size={21} className="s-green" /></span>
          <span className="s-ink" style={{ fontWeight: 700, fontSize: 16 }}>Chats</span>
        </Link>
      </div>
      <button className="s-btn s-btn-ghost" style={{ width: '100%', marginTop: 18, padding: 14 }} onClick={async () => { await logout(); navigate('/account') }}>
        <LogOut size={18} /> Sign out
      </button>
    </div>
  )
}

export default function Account() {
  const { member, notice } = useMemberSession()
  const [params, setParams] = useSearchParams()
  const { login } = useMemberSession()
  const [submitted, setSubmitted] = useState(null) // { codeWrong } after an application that waits for the SACCO
  const [pendingCode, setPendingCode] = useState(null) // { code, memberName }: a code that must get an email and password
  const view = params.get('view') || 'choose'
  const go = (v) => setParams(v === 'choose' ? {} : { view: v })

  const isAdmin = useAuthStore(s => s.isAuthenticated)
  const resetting = useAuthStore(s => s.passwordRecovery || !!s.linkError)
  if (resetting) return <div className="s-wrap" style={{ paddingTop: 20, paddingBottom: 24 }}><ResetPassword /></div>
  if (isAdmin) return <div className="s-wrap" style={{ paddingTop: 20, paddingBottom: 24 }}><AdminAccount /></div>
  if (member) return <MemberPortal />

  return (
    <div className="s-wrap" style={{ paddingTop: 20, paddingBottom: 24 }}>
      {pendingCode ? (
        <AddLogin pending={pendingCode} onCancel={() => setPendingCode(null)} />
      ) : submitted ? (
        <div className="s-card" style={{ padding: 24, textAlign: 'center', maxWidth: 460, margin: '0 auto' }}>
          <CheckCircle2 size={44} className="s-green" style={{ margin: '0 auto' }} />
          <div className="s-h2" style={{ marginTop: 10 }}>Application received</div>
          <p className="s-muted" style={{ fontSize: 14, marginTop: 6 }}>
            {submitted.codeWrong ? 'That member code did not match your name, so the SACCO will check your details. ' : 'Thank you. The SACCO will review your details. '}
            Once you are approved, sign in with your email and password.
          </p>
          <button className="s-btn s-btn-ghost" style={{ marginTop: 16 }} onClick={() => { setSubmitted(null); go('choose') }}>Done</button>
        </div>
      ) : view === 'signup' ? (
        <SignUp onBack={() => go('choose')} onDone={({ account, codeWrong }) => { if (account) login(account); else setSubmitted({ codeWrong }); window.scrollTo(0, 0) }} />
      ) : view === 'code' ? (
        <CodeLogin onBack={() => go('choose')} onNeedsLogin={setPendingCode} />
      ) : view === 'status' ? (
        <StatusCheck onBack={() => go('choose')} />
      ) : (
        <SignInPage onSignUp={() => go('signup')} onStatus={() => go('status')} notice={notice} onNeedsLogin={setPendingCode} />
      )}
    </div>
  )
}
