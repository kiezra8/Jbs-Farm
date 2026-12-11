import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { UserPlus, KeyRound, Search, Camera, ArrowLeft, Loader2, CheckCircle2 } from 'lucide-react'
import { useMemberSession } from './useMemberSession'
import { submitApplication, loginWithCode, checkApplicationStatus } from './memberApi'
import { compressImage } from './imageUtils'
import MemberPortal from './MemberPortal'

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

function BackButton({ onClick }) {
  return <button type="button" onClick={onClick} className="s-btn s-btn-ghost" style={{ padding: '7px 12px', marginBottom: 14 }}><ArrowLeft size={16} /> Back</button>
}

const EMPTY = {
  fullName: '', phone: '', email: '', nin: '', dateOfBirth: '', gender: '', address: '', occupation: '', photo: '',
  nokName: '', nokPhone: '', nokRelationship: '', nokNin: '', nokPhoto: '',
}

function SignUp({ onBack, onDone }) {
  const [f, setF] = useState(EMPTY)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF(s => ({ ...s, [k]: e.target ? e.target.value : e }))

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!f.photo) return setError('Please add your photo.')
    if (!f.nokPhoto) return setError("Please add your next of kin's photo.")
    if (f.phone.replace(/\D/g, '').length < 9) return setError('Enter a valid phone number.')
    setBusy(true)
    try { await submitApplication(f); onDone() } catch (x) { setError(x.message) } finally { setBusy(false) }
  }

  return (
    <form onSubmit={submit}>
      <BackButton onClick={onBack} />
      <div className="s-h2">Become a member</div>
      <p className="s-muted" style={{ fontSize: 14, marginTop: 4 }}>Fill in your details. The admin will review your application and give you a member code.</p>

      <div className="s-card" style={{ padding: 16, marginTop: 16 }}>
        <div className="s-kicker" style={{ marginBottom: 12 }}>Your details</div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="md:col-span-2"><PhotoPicker label="Your photo" value={f.photo} onChange={set('photo')} required /></div>
          <Field label="Full name" required><input required className="s-input" value={f.fullName} onChange={set('fullName')} autoComplete="name" /></Field>
          <Field label="Phone number" required><input required type="tel" className="s-input" value={f.phone} onChange={set('phone')} placeholder="07XX XXX XXX" autoComplete="tel" /></Field>
          <Field label="National ID (NIN)"><input className="s-input" value={f.nin} onChange={set('nin')} /></Field>
          <Field label="Email"><input type="email" className="s-input" value={f.email} onChange={set('email')} autoComplete="email" /></Field>
          <Field label="Date of birth"><input type="date" className="s-input" value={f.dateOfBirth} onChange={set('dateOfBirth')} /></Field>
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
        {busy ? <Loader2 size={18} className="s-spin" /> : <UserPlus size={18} />} Submit application
      </button>
    </form>
  )
}

function CodeLogin({ onBack }) {
  const { login, notice, clearNotice } = useMemberSession()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError(''); clearNotice()
    try { login(await loginWithCode(code)) } catch (x) { setError(x.message) } finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit} style={{ maxWidth: 440, margin: '0 auto' }}>
      <BackButton onClick={onBack} />
      <div className="s-h2">Member login</div>
      <p className="s-muted" style={{ fontSize: 14, marginTop: 4 }}>Enter the member code the admin gave you.</p>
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
              {result.status === 'pending' && 'Your application is waiting for the admin to review it.'}
              {result.status === 'approved' && 'Your application was approved. The admin will give you your member code — then log in with it.'}
              {result.status === 'declined' && 'Your application was declined.'}
            </p>
            {result.status === 'declined' && result.decisionReason && <p className="s-muted" style={{ fontSize: 13.5, marginTop: 4 }}>Reason: {result.decisionReason}</p>}
          </div>
        )}
      </div>
    </form>
  )
}

export default function Account() {
  const { member, notice } = useMemberSession()
  const [params, setParams] = useSearchParams()
  const [submitted, setSubmitted] = useState(false)
  const view = params.get('view') || 'choose'
  const go = (v) => setParams(v === 'choose' ? {} : { view: v })

  if (member) return <MemberPortal />

  return (
    <div className="s-wrap" style={{ paddingTop: 20, paddingBottom: 24 }}>
      {submitted ? (
        <div className="s-card" style={{ padding: 24, textAlign: 'center', maxWidth: 460, margin: '0 auto' }}>
          <CheckCircle2 size={44} className="s-green" style={{ margin: '0 auto' }} />
          <div className="s-h2" style={{ marginTop: 10 }}>Application received</div>
          <p className="s-muted" style={{ fontSize: 14, marginTop: 6 }}>
            Thank you. The admin will review your details. Once approved you will receive your member code to log in.
          </p>
          <button className="s-btn s-btn-ghost" style={{ marginTop: 16 }} onClick={() => { setSubmitted(false); go('choose') }}>Done</button>
        </div>
      ) : view === 'signup' ? (
        <SignUp onBack={() => go('choose')} onDone={() => setSubmitted(true)} />
      ) : view === 'code' ? (
        <CodeLogin onBack={() => go('choose')} />
      ) : view === 'status' ? (
        <StatusCheck onBack={() => go('choose')} />
      ) : (
        <div style={{ maxWidth: 520, margin: '0 auto' }}>
          <div className="s-card" style={{ padding: 18 }}>
            <div className="s-kicker">Welcome</div>
            <h1 className="s-h2" style={{ marginTop: 4 }}>Farmers saving, investing and growing together</h1>
            <p className="s-muted" style={{ fontSize: 14.5, marginTop: 6, lineHeight: 1.55 }}>
              JB's Team 100 Modern Farmers SACCO helps members save every month, own shares, and invest in dairy
              farming through our investment club — while the farm supplies fresh milk, yoghurt, manure and feeds.
            </p>
          </div>
          <p className="s-muted" style={{ fontSize: 14.5, marginTop: 18 }}>Join the SACCO or log in to see your savings and shares.</p>
          {notice && <div className="s-alert s-alert-error" style={{ marginTop: 12 }}>{notice}</div>}
          <div className="grid gap-3" style={{ marginTop: 18 }}>
            <button className="s-card text-left" style={{ padding: 18, display: 'flex', gap: 14, alignItems: 'center', cursor: 'pointer' }} onClick={() => go('signup')}>
              <span style={{ width: 48, height: 48, borderRadius: 14, background: 'var(--s-green-100)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><UserPlus size={22} className="s-green" /></span>
              <span><span className="s-ink" style={{ display: 'block', fontWeight: 700, fontSize: 16 }}>Sign up</span><span className="s-muted" style={{ fontSize: 13.5 }}>New here? Apply to become a member.</span></span>
            </button>
            <button className="s-card text-left" style={{ padding: 18, display: 'flex', gap: 14, alignItems: 'center', cursor: 'pointer' }} onClick={() => go('code')}>
              <span style={{ width: 48, height: 48, borderRadius: 14, background: 'var(--s-brown-100)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><KeyRound size={22} className="s-brown" /></span>
              <span><span className="s-ink" style={{ display: 'block', fontWeight: 700, fontSize: 16 }}>Already a member</span><span className="s-muted" style={{ fontSize: 13.5 }}>Log in with the code the admin gave you.</span></span>
            </button>
          </div>
          <button className="s-link" style={{ background: 'none', border: 0, cursor: 'pointer', marginTop: 16 }} onClick={() => go('status')}>Check my application status</button>
        </div>
      )}
    </div>
  )
}
