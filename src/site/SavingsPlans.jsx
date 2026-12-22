import { useEffect, useMemo, useState } from 'react'
import { Loader2, Trash2, Plus, HeartPulse, Map, GraduationCap, Home, Beef, Store, Target } from 'lucide-react'
import { listGoals, addGoal, deleteGoal } from './memberApi'
import { monthlyPace, sharePlans } from './memberLedger'
import { formatUGXShort as ugx } from './imageUtils'

const SHARE_PRICE = 100000
const TYPES = [
  ['Health package', HeartPulse], ['Land', Map], ['School fees', GraduationCap], ['House', Home],
  ['Livestock', Beef], ['Business', Store], ['Something else', Target],
]
// The kind of plan is the first part of its title: "Land: plot in the village"
const iconFor = (title) => (TYPES.find(([t]) => title === t || title.startsWith(`${t}: `)) || [null, Target])[1]
const EMPTY = { type: 'Health package', note: '', targetAmount: '', targetDate: '' }

const monthsUntil = (d) => {
  const now = new Date()
  return Math.max(0, (d.getFullYear() - now.getFullYear()) * 12 + (d.getMonth() - now.getMonth()))
}

export default function SavingsPlans({ memberId, savingsBalance, transactions }) {
  const [goals, setGoals] = useState([])
  const [form, setForm] = useState(EMPTY)
  const [calc, setCalc] = useState({ monthly: '50000', months: '12' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () => listGoals().then(setGoals).catch(e => setError(e.message))
  useEffect(() => { load() }, [memberId])

  const pace = useMemo(() => monthlyPace(transactions), [transactions])
  const plans = useMemo(() => sharePlans(goals, savingsBalance).map(g => {
    const due = g.targetDate ? new Date(`${g.targetDate}T00:00:00`) : null
    const months = due ? monthsUntil(due) : 0
    return { ...g, due, perMonth: months > 0 ? Math.ceil(g.remaining / months) : null }
  }), [goals, savingsBalance])
  const totalPerMonth = plans.reduce((s, p) => s + (p.perMonth || 0), 0)
  const other = form.type === 'Something else'

  const save = async (e) => {
    e.preventDefault()
    setError('')
    const amount = Number(form.targetAmount)
    const note = form.note.trim()
    if (other && !note) return setError('Write what you are saving for.')
    if (!(amount > 0)) return setError('Enter the amount you want to reach.')
    setBusy(true)
    try {
      const title = other ? note : note ? `${form.type}: ${note}` : form.type
      await addGoal({ title, targetAmount: Math.round(amount), targetDate: form.targetDate || null })
      setForm(EMPTY)
      await load()
    } catch (x) { setError(x.message) } finally { setBusy(false) }
  }

  const remove = (g) => {
    if (!window.confirm(`Remove the plan "${g.title}"? Your savings are not affected.`)) return
    deleteGoal(g.id).then(load).catch(e => setError(e.message))
  }

  const calcTotal = (Number(calc.monthly) || 0) * (Number(calc.months) || 0)
  const moreShares = Math.floor(calcTotal / SHARE_PRICE)

  return (
    <div className="grid gap-3">
      <div className="s-card" style={{ padding: 16 }}>
        <div className="s-stat-label">Savings available for your plans</div>
        <div className="s-stat-value">{ugx(savingsBalance)}</div>
        <p className="s-muted" style={{ fontSize: 13.5, marginTop: 6 }}>
          {pace > 0 && <>You paid in <b className="s-ink">{ugx(pace)}</b> a month on average over the last 6 months (savings and shares). </>}
          {totalPerMonth > 0 && <>Your plans need <b className="s-ink">{ugx(totalPerMonth)}</b> a month in total. </>}
          {plans.length > 1 && <>Your savings are counted towards the plan with the earliest date first.</>}
        </p>
      </div>

      {plans.map(g => {
        const Icon = iconFor(g.title)
        const pct = g.target ? (g.saved / g.target) * 100 : 0
        return (
          <div key={g.id} className="s-card" style={{ padding: 16 }}>
            <div className="flex items-start justify-between gap-2">
              <div style={{ minWidth: 0 }}>
                <div className="flex items-center gap-2"><Icon size={18} className="s-brown" style={{ flexShrink: 0 }} /><span className="s-ink" style={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{g.title}</span></div>
                <div className="s-muted" style={{ fontSize: 12.5, marginTop: 2 }}>Target {ugx(g.target)}{g.due ? ` by ${g.due.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}` : ''}</div>
              </div>
              <button className="s-btn s-btn-ghost" style={{ padding: 7 }} aria-label={`Remove ${g.title}`} onClick={() => remove(g)}><Trash2 size={15} /></button>
            </div>
            <div className="s-bar-track" style={{ marginTop: 12 }}><div className="s-bar-fill" style={{ width: `${pct}%` }} /></div>
            <div className="flex justify-between" style={{ fontSize: 12.5, marginTop: 6 }}>
              <span className="s-ink">{ugx(g.saved)} saved ({Math.floor(pct)}%)</span>
              <span className="s-muted">{g.remaining > 0 ? `${ugx(g.remaining)} to go` : 'Goal reached'}</span>
            </div>
            {g.remaining > 0 && g.due && (
              <p className="s-muted" style={{ fontSize: 13, marginTop: 8 }}>
                {g.perMonth !== null ? <>Save <b className="s-ink">{ugx(g.perMonth)}</b> a month to reach it on time.</> : 'The target month has arrived.'}
              </p>
            )}
          </div>
        )
      })}

      <form onSubmit={save} className="s-card" style={{ padding: 16 }}>
        <div className="s-ink" style={{ fontWeight: 700, marginBottom: 10 }}>New savings plan</div>
        <span className="s-label">What are you saving for?</span>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2" style={{ marginBottom: 12 }}>
          {TYPES.map(([t, Icon]) => (
            <button key={t} type="button" aria-pressed={form.type === t} onClick={() => setForm({ ...form, type: t })}
              className={`s-btn ${form.type === t ? 's-btn-primary' : 's-btn-ghost'}`} style={{ padding: '10px 8px', fontSize: 13 }}><Icon size={16} /> {t}</button>
          ))}
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <div><span className="s-label">{other ? 'Name of the plan' : 'More details (optional)'}</span><input className="s-input" aria-label="Plan details" maxLength={80} value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} placeholder={other ? 'e.g. Wedding' : ''} /></div>
          <div><span className="s-label">Target amount (UGX)</span><input type="number" min="1" inputMode="numeric" aria-label="Target amount" className="s-input" value={form.targetAmount} onChange={e => setForm({ ...form, targetAmount: e.target.value })} /></div>
          <div><span className="s-label">By when? (optional)</span><input type="date" className="s-input" aria-label="Target date" value={form.targetDate} onChange={e => setForm({ ...form, targetDate: e.target.value })} /></div>
        </div>
        {error && <div className="s-alert s-alert-error" style={{ marginTop: 12 }}>{error}</div>}
        <button className="s-btn s-btn-primary" style={{ marginTop: 12 }} disabled={busy}>{busy ? <Loader2 size={17} className="s-spin" /> : <Plus size={17} />} Add plan</button>
      </form>

      <div className="s-card" style={{ padding: 16 }}>
        <div className="s-ink" style={{ fontWeight: 700, marginBottom: 10 }}>Savings calculator</div>
        <div className="grid grid-cols-2 gap-3">
          <div><span className="s-label">Save each month (UGX)</span><input type="number" min="0" className="s-input" value={calc.monthly} onChange={e => setCalc({ ...calc, monthly: e.target.value })} /></div>
          <div><span className="s-label">For how many months</span><input type="number" min="0" className="s-input" value={calc.months} onChange={e => setCalc({ ...calc, months: e.target.value })} /></div>
        </div>
        <p className="s-muted" style={{ fontSize: 13.5, marginTop: 10 }}>
          You will add <b className="s-ink">{ugx(calcTotal)}</b>, making a balance of <b className="s-ink">{ugx(savingsBalance + calcTotal)}</b>.
          {' '}What you add is enough for <b className="s-ink">{moreShares}</b> more share{moreShares === 1 ? '' : 's'} at {ugx(SHARE_PRICE)} each.
        </p>
      </div>
    </div>
  )
}
