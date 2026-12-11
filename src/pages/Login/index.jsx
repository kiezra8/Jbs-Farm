import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Eye, EyeOff, Lock, Beef, Mail, KeyRound, Loader2, ArrowLeft } from 'lucide-react'
import { useAuthStore } from '../../store/useAuthStore'
import { useNavigate, Link } from 'react-router-dom'

export default function Login() {
  const { signIn, createAdminAccount, sendPasswordReset, setNewPassword, isAuthenticated, passwordRecovery } = useAuthStore()
  const navigate = useNavigate()
  const [mode, setMode] = useState('signin') // signin | create | forgot
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (isAuthenticated && !passwordRecovery) navigate('/dashboard', { replace: true })
  }, [isAuthenticated, passwordRecovery])

  const switchMode = (m) => { setMode(m); setError(''); setInfo(''); setPassword(''); setConfirm('') }

  const run = async (fn) => {
    setBusy(true); setError(''); setInfo('')
    try { await fn() } catch (e) { setError(e.message || String(e)) } finally { setBusy(false) }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (passwordRecovery) {
      if (password.length < 8) return setError('Use at least 8 characters.')
      if (password !== confirm) return setError('The passwords do not match.')
      return run(async () => { await setNewPassword(password); navigate('/dashboard', { replace: true }) })
    }
    if (mode === 'signin') return run(async () => { await signIn(email, password); navigate('/dashboard', { replace: true }) })
    if (mode === 'create') {
      if (password.length < 8) return setError('Use at least 8 characters.')
      if (password !== confirm) return setError('The passwords do not match.')
      return run(async () => {
        const result = await createAdminAccount(email, password)
        if (result === 'signed-in') navigate('/dashboard', { replace: true })
        else { setInfo('Almost done. Open the confirmation email sent to your inbox, then come back and sign in.'); setMode('signin'); setPassword(''); setConfirm('') }
      })
    }
    if (mode === 'forgot') return run(async () => { await sendPasswordReset(email); setInfo('A password reset link was sent to your email.') })
  }

  const title = passwordRecovery ? 'Set a new password'
    : mode === 'create' ? 'Create the admin password'
    : mode === 'forgot' ? 'Reset your password'
    : 'Admin sign in'

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden"
      style={{ background: 'radial-gradient(ellipse at 20% 50%, rgba(34,197,94,0.08) 0%, transparent 50%), radial-gradient(ellipse at 80% 20%, rgba(59,130,246,0.06) 0%, transparent 50%), #020617' }}>

      {/* Background grid */}
      <div className="absolute inset-0 opacity-5"
        style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)', backgroundSize: '40px 40px' }} />

      {/* Floating orbs */}
      <div className="absolute top-20 left-20 w-64 h-64 rounded-full opacity-10 animate-pulse"
        style={{ background: 'radial-gradient(circle, #22c55e, transparent 70%)' }} />
      <div className="absolute bottom-20 right-20 w-48 h-48 rounded-full opacity-8 animate-pulse"
        style={{ background: 'radial-gradient(circle, #3b82f6, transparent 70%)', animationDelay: '1s' }} />

      <motion.div
        initial={{ opacity: 0, y: 40, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-sm mx-4"
      >
        {/* Logo */}
        <div className="text-center mb-8">
          <motion.div
            initial={{ scale: 0 }} animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
            className="w-20 h-20 rounded-3xl flex items-center justify-center mx-auto mb-4"
            style={{ background: 'linear-gradient(135deg, #22c55e, #16a34a)', boxShadow: '0 0 40px rgba(34,197,94,0.4)' }}
          >
            <Beef size={38} className="text-white" />
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
            className="font-display font-bold text-3xl text-white mb-1"
          >
            JBS Farm
          </motion.h1>
          <motion.p
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}
            className="text-slate-400 text-sm"
          >
            Smart Farm Management System
          </motion.p>
        </div>

        {/* Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}
          className="glass-card p-8"
        >
          <div className="flex items-center gap-2 mb-6">
            <Lock size={16} className="text-green-400" />
            <span className="text-sm font-medium text-slate-300">{title}</span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!passwordRecovery && (
              <div className="relative">
                <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Admin email"
                  className="input-field pl-9" autoComplete="email" autoFocus required />
              </div>
            )}

            {(passwordRecovery || mode !== 'forgot') && (
              <div className="relative">
                <KeyRound size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type={showPw ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)}
                  placeholder={passwordRecovery || mode === 'create' ? 'New password (8+ characters)' : 'Password'}
                  className="input-field pl-9 pr-10" autoComplete={mode === 'signin' && !passwordRecovery ? 'current-password' : 'new-password'} required />
                <button type="button" onClick={() => setShowPw(s => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors">
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            )}

            {(passwordRecovery || mode === 'create') && (
              <input type={showPw ? 'text' : 'password'} value={confirm} onChange={e => setConfirm(e.target.value)}
                placeholder="Repeat password" className="input-field" autoComplete="new-password" required />
            )}

            {error && (
              <motion.p initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }}
                className="text-red-400 text-sm text-center">{error}</motion.p>
            )}
            {info && <p className="text-green-400 text-sm text-center">{info}</p>}

            <button type="submit" disabled={busy}
              className="btn-primary w-full justify-center py-3 text-base disabled:opacity-40 disabled:cursor-not-allowed">
              {busy && <Loader2 size={16} className="animate-spin" />}
              {passwordRecovery ? 'Save new password' : mode === 'create' ? 'Create password' : mode === 'forgot' ? 'Send reset link' : 'Sign in'}
            </button>
          </form>

          {!passwordRecovery && (
            <div className="mt-5 space-y-2 text-center text-xs">
              {mode === 'signin' ? (
                <>
                  <button type="button" onClick={() => switchMode('forgot')} className="block w-full text-slate-400 hover:text-white">Forgot password?</button>
                  <button type="button" onClick={() => switchMode('create')} className="block w-full text-slate-500 hover:text-white">First time? Create the admin password</button>
                </>
              ) : (
                <button type="button" onClick={() => switchMode('signin')} className="inline-flex items-center gap-1 text-slate-400 hover:text-white"><ArrowLeft size={12} /> Back to sign in</button>
              )}
            </div>
          )}
        </motion.div>

        <p className="text-center text-xs text-slate-500 mt-4">
          <Link to="/" className="hover:text-white">← Back to the SACCO website</Link>
        </p>

        <p className="text-center text-xs text-slate-600 mt-6">
          JBS Farm Management System v1.0 · Offline-First
        </p>
      </motion.div>
    </div>
  )
}
