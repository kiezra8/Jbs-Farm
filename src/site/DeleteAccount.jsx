import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Trash2, Loader2, CheckCircle2 } from 'lucide-react'
import { useMemberSession } from './useMemberSession'
import { deleteMyAccount, deleteAccountWithPassword } from './memberApi'
import { CONTACT } from './siteContent'

const RED = { background: '#b42318', borderColor: '#b42318', color: '#fff' }

function WhatHappens() {
  return (
    <ul className="s-muted" style={{ fontSize: 13.5, lineHeight: 1.6, margin: '8px 0 0', paddingLeft: 18 }}>
      <li>Deleted at once: your email and password login, your member number login, your authenticator app link and your savings plans. You are logged out on every phone.</li>
      <li>Kept, because the law and SACCO rules require it: your savings, shares, transactions and membership file. Deleting the app account does not end your SACCO membership or pay out your money.</li>
      <li>This cannot be undone. To use the app again, ask the SACCO office for a new member number.</li>
    </ul>
  )
}

// The final step: type DELETE, then press the button
function Confirm({ busy, error, onConfirm, onCancel }) {
  const [word, setWord] = useState('')
  return (
    <form onSubmit={(e) => { e.preventDefault(); onConfirm() }} style={{ marginTop: 12 }}>
      <span className="s-label">Type DELETE to confirm</span>
      <input className="s-input" value={word} onChange={e => setWord(e.target.value)} autoCapitalize="characters" autoComplete="off" aria-label="Type DELETE to confirm" />
      {error && <div className="s-alert s-alert-error" style={{ marginTop: 10 }}>{error}</div>}
      <button className="s-btn" style={{ ...RED, width: '100%', marginTop: 12, padding: 13 }} disabled={busy || word.trim().toUpperCase() !== 'DELETE'}>
        {busy ? <Loader2 size={17} className="s-spin" /> : <Trash2 size={17} />} Delete my account for good
      </button>
      {onCancel && <button type="button" className="s-link" style={{ background: 'none', border: 0, cursor: 'pointer', marginTop: 10, display: 'block', marginInline: 'auto' }} onClick={onCancel}>Cancel</button>}
    </form>
  )
}

// In the member area (My details), and on the page below for a member logged in on this device
export function DeleteMyAccount() {
  const { logout } = useMemberSession()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async () => {
    setBusy(true); setError('')
    try { await deleteMyAccount(); logout('Your account has been deleted.') } catch (x) { setError(x.message); setBusy(false) }
  }
  return (
    <div className="s-card" style={{ padding: 16, marginTop: 14, borderColor: '#f3c5c0' }}>
      <div className="s-ink" style={{ fontWeight: 700 }}>Delete my account</div>
      <WhatHappens />
      {open
        ? <Confirm busy={busy} error={error} onConfirm={run} onCancel={() => { setOpen(false); setError('') }} />
        : <button className="s-btn" style={{ ...RED, width: '100%', marginTop: 12 }} onClick={() => setOpen(true)}><Trash2 size={16} /> Delete my account</button>}
    </div>
  )
}

// Public page: https://jbsteam100mfsacco.com/delete-account (the link given to Google Play)
export default function DeleteAccountPage() {
  useEffect(() => { window.scrollTo(0, 0) }, [])
  const { member } = useMemberSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [step, setStep] = useState('form') // form → confirm → done
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [justDeleted, setJustDeleted] = useState(false)

  const run = async () => {
    setBusy(true); setError('')
    try { await deleteAccountWithPassword(email, password); setPassword(''); setStep('done') } catch (x) { setError(x.message) } finally { setBusy(false) }
  }
  // The member on this device deleted their account: show the same "done" message
  useEffect(() => { if (member) setJustDeleted(true) }, [member])
  const deletedHere = justDeleted && !member

  return (
    <div className="s-wrap" style={{ paddingTop: 22, paddingBottom: 28, maxWidth: 620 }}>
      <h1 className="s-h2" style={{ fontSize: 28 }}>Delete your account</h1>
      <p className="s-muted" style={{ fontSize: 15, marginTop: 6, lineHeight: 1.6 }}>
        Delete your JB's Team 100 Modern Farmers SACCO app account. In the app you can also do this yourself: log in, open <b>My details</b> and press <b>Delete my account</b>.
      </p>

      <div className="s-card" style={{ padding: 16, marginTop: 16 }}>
        <div className="s-ink" style={{ fontWeight: 700 }}>What happens</div>
        <WhatHappens />
      </div>

      {step === 'done' || deletedHere ? (
        <div className="s-card" style={{ padding: 22, marginTop: 14, textAlign: 'center' }}>
          <CheckCircle2 size={40} className="s-green" style={{ margin: '0 auto' }} />
          <div className="s-h2" style={{ marginTop: 8 }}>Your account has been deleted</div>
          <p className="s-muted" style={{ fontSize: 14, marginTop: 6 }}>Your login no longer works. For anything about your savings or shares, call {CONTACT.phone}.</p>
        </div>
      ) : member ? (
        <DeleteMyAccount />
      ) : (
        <div className="s-card" style={{ padding: 16, marginTop: 14 }}>
          <div className="s-ink" style={{ fontWeight: 700 }}>Delete with your email and password</div>
          {step === 'form' ? (
            <form onSubmit={(e) => { e.preventDefault(); setError(''); if (!email.trim() || !password) return setError('Enter your email and password.'); setStep('confirm') }}>
              <span className="s-label" style={{ marginTop: 10, display: 'block' }}>Email</span>
              <input type="email" className="s-input" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required />
              <span className="s-label" style={{ marginTop: 12, display: 'block' }}>Password</span>
              <input type="password" className="s-input" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required />
              {error && <div className="s-alert s-alert-error" style={{ marginTop: 10 }}>{error}</div>}
              <button className="s-btn" style={{ ...RED, width: '100%', marginTop: 12 }}><Trash2 size={16} /> Continue</button>
            </form>
          ) : (
            <>
              <p className="s-muted" style={{ fontSize: 13.5, marginTop: 8 }}>Deleting the account of <b className="s-ink">{email.trim()}</b>.</p>
              <Confirm busy={busy} error={error} onConfirm={run} onCancel={() => { setStep('form'); setError('') }} />
            </>
          )}
          <p className="s-muted" style={{ fontSize: 13, marginTop: 14, lineHeight: 1.55 }}>
            Signed in with Google, or forgot your password? <Link to="/account" className="s-link">Log in</Link> and use <b>My details → Delete my account</b>, or call the SACCO office on {CONTACT.phone}{CONTACT.location ? ` or visit us at ${CONTACT.location}` : ''} and we will delete it for you.
          </p>
        </div>
      )}
    </div>
  )
}
