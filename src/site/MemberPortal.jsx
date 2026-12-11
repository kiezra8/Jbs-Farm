import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { LogOut, Download, Loader2, Target, Trash2, Plus, Wallet, PieChart, TrendingUp, Sprout, RefreshCw, Megaphone, ChevronRight } from 'lucide-react'
import { useMemberSession } from './useMemberSession'
import { getPortalData, listGoals, addGoal, deleteGoal } from './memberApi'
import { formatUGXShort as ugx } from './imageUtils'
import { generateMemberStatementPDF } from '../utils/memberStatementPdf'

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const SHARE_PRICE = 100000

function MonthlyBars({ yearRow }) {
  const values = MONTHS.map(m => Number(yearRow?.[m]) || 0)
  const max = Math.max(...values, 1)
  return (
    <div className="s-cols">
      {MONTHS.map((m, i) => (
        <div key={m} className="s-col" title={`${m.toUpperCase()}: ${ugx(values[i])}`}>
          <div className={`s-col-bar ${values[i] ? '' : 'zero'}`} style={{ height: `${Math.max(2, (values[i] / max) * 100)}%` }} />
          <span className="s-col-label">{m.slice(0, 1).toUpperCase()}</span>
        </div>
      ))}
    </div>
  )
}

function Overview({ data, savingsBalance, shareCount }) {
  const { member, investor, yearlySavings } = data
  const thisYear = String(new Date().getFullYear())
  const yearRow = yearlySavings.find(y => String(y.year) === thisYear) || yearlySavings[0]
  const yearTotal = yearRow ? (Number(yearRow.total) || MONTHS.reduce((s, m) => s + (Number(yearRow[m]) || 0), 0)) : 0
  const invPaid = Number(investor?.investmentAmount) || 0
  const invTarget = Number(investor?.programAmount) || 0

  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="s-stat"><div className="s-stat-label flex items-center gap-1"><Wallet size={14} /> Savings balance</div><div className="s-stat-value">{ugx(savingsBalance)}</div></div>
        <div className="s-stat"><div className="s-stat-label flex items-center gap-1"><PieChart size={14} /> Shares</div><div className="s-stat-value">{shareCount}</div><div className="s-muted" style={{ fontSize: 12 }}>worth {ugx(shareCount * SHARE_PRICE)}</div></div>
        <div className="s-stat"><div className="s-stat-label flex items-center gap-1"><TrendingUp size={14} /> Saved in {yearRow?.year || thisYear}</div><div className="s-stat-value">{ugx(yearTotal)}</div></div>
        <div className="s-stat"><div className="s-stat-label">Total (savings + shares)</div><div className="s-stat-value">{ugx(savingsBalance + shareCount * SHARE_PRICE)}</div></div>
      </div>

      {(Number(member?.mandatory) > 0 || Number(member?.withdrawable) > 0) && (
        <div className="grid grid-cols-2 gap-3">
          <div className="s-stat"><div className="s-stat-label">Mandatory savings</div><div className="s-stat-value" style={{ fontSize: 18 }}>{ugx(member.mandatory)}</div></div>
          <div className="s-stat"><div className="s-stat-label">Withdrawable</div><div className="s-stat-value" style={{ fontSize: 18 }}>{ugx(member.withdrawable)}</div></div>
        </div>
      )}

      <div className="s-card" style={{ padding: 16 }}>
        <div className="flex items-center justify-between" style={{ marginBottom: 12 }}>
          <div className="s-ink" style={{ fontWeight: 700 }}>Monthly savings {yearRow ? `· ${yearRow.year}` : ''}</div>
        </div>
        {yearRow ? <MonthlyBars yearRow={yearRow} /> : <div className="s-empty">No monthly savings recorded yet.</div>}
      </div>

      {investor && (
        <div className="s-card" style={{ padding: 16 }}>
          <div className="flex items-center gap-2"><Sprout size={18} className="s-green" /><span className="s-ink" style={{ fontWeight: 700 }}>Investment club · {investor.investorType || 'Investor'}</span></div>
          <div className="s-muted" style={{ fontSize: 13, marginTop: 4 }}>{investor.investmentPhase || ''}</div>
          {invTarget > 0 && (
            <>
              <div className="flex justify-between" style={{ fontSize: 13, marginTop: 10 }}>
                <span className="s-ink">Paid {ugx(invPaid)}</span><span className="s-muted">of {ugx(invTarget)}</span>
              </div>
              <div className="s-bar-track" style={{ marginTop: 6 }}><div className="s-bar-fill" style={{ width: `${Math.min(100, (invPaid / invTarget) * 100)}%` }} /></div>
            </>
          )}
        </div>
      )}
    </div>
  )
}

function Statement({ data, onDownload }) {
  const { yearlySavings, transactions } = data
  const [year, setYear] = useState(yearlySavings[0]?.year || '')
  const row = yearlySavings.find(y => String(y.year) === String(year))
  return (
    <div className="grid gap-3">
      <button className="s-btn s-btn-primary" onClick={onDownload}><Download size={17} /> Download full statement (PDF)</button>

      <div className="s-card" style={{ overflow: 'hidden' }}>
        <div className="flex items-center justify-between" style={{ padding: '12px 14px' }}>
          <span className="s-ink" style={{ fontWeight: 700 }}>Savings by month</span>
          {yearlySavings.length > 0 && (
            <select className="s-input" style={{ width: 'auto', padding: '6px 10px', fontSize: 13 }} value={year} onChange={e => setYear(e.target.value)}>
              {yearlySavings.map(y => <option key={y.id} value={y.year}>{y.year}</option>)}
            </select>
          )}
        </div>
        {row ? (
          <table className="s-table">
            <thead><tr><th>Month</th><th style={{ textAlign: 'right' }}>Amount</th></tr></thead>
            <tbody>
              {MONTHS.map(m => (
                <tr key={m}><td>{m.charAt(0).toUpperCase() + m.slice(1)}</td><td style={{ textAlign: 'right' }}>{ugx(row[m])}</td></tr>
              ))}
              <tr><td style={{ fontWeight: 700 }}>Total</td><td style={{ textAlign: 'right', fontWeight: 700 }}>{ugx(row.total || MONTHS.reduce((s, m) => s + (Number(row[m]) || 0), 0))}</td></tr>
            </tbody>
          </table>
        ) : <div className="s-empty">No monthly savings recorded yet.</div>}
      </div>

      <div className="s-card" style={{ overflow: 'hidden' }}>
        <div className="s-ink" style={{ fontWeight: 700, padding: '12px 14px' }}>Transaction history</div>
        {transactions.length === 0 ? <div className="s-empty">No transactions recorded yet.</div> : (
          <div style={{ overflowX: 'auto' }}>
            <table className="s-table">
              <thead><tr><th>Date</th><th>Details</th><th style={{ textAlign: 'right' }}>Amount</th></tr></thead>
              <tbody>
                {transactions.map(t => (
                  <tr key={t.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{t.date ? new Date(t.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}</td>
                    <td>{t.category}{t.description ? <span className="s-muted" style={{ display: 'block', fontSize: 12 }}>{t.description}</span> : null}</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap', fontWeight: 600 }} className={t.type === 'Expense' ? 's-red' : 's-green'}>
                      {t.type === 'Expense' ? '−' : '+'}{ugx(t.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

function monthsBetween(from, to) {
  return Math.max(0, (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth()))
}

function Planning({ memberId, savingsBalance, yearlySavings }) {
  const [goals, setGoals] = useState([])
  const [form, setForm] = useState({ title: '', targetAmount: '', targetDate: '' })
  const [calc, setCalc] = useState({ monthly: '50000', months: '12' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () => listGoals(memberId).then(setGoals).catch(e => setError(e.message))
  useEffect(() => { load() }, [memberId])

  // Average of the last 12 months that have a record
  const avgMonthly = useMemo(() => {
    const vals = []
    const rows = [...yearlySavings].sort((a, b) => String(b.year).localeCompare(String(a.year)))
    for (const r of rows) for (const m of [...MONTHS].reverse()) {
      const v = Number(r[m]) || 0
      if (v > 0 && vals.length < 12) vals.push(v)
    }
    return vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : 0
  }, [yearlySavings])

  const save = async (e) => {
    e.preventDefault()
    setError('')
    const amount = Number(form.targetAmount)
    if (!form.title.trim() || !(amount > 0)) return setError('Give the plan a name and a target amount.')
    setBusy(true)
    try {
      await addGoal({ memberId, title: form.title.trim(), targetAmount: Math.round(amount), targetDate: form.targetDate || null })
      setForm({ title: '', targetAmount: '', targetDate: '' })
      await load()
    } catch (x) { setError(x.message) } finally { setBusy(false) }
  }

  const calcTotal = (Number(calc.monthly) || 0) * (Number(calc.months) || 0)

  return (
    <div className="grid gap-3">
      <div className="s-card" style={{ padding: 16 }}>
        <div className="s-ink" style={{ fontWeight: 700 }}>Your saving pace</div>
        <p className="s-muted" style={{ fontSize: 13.5, marginTop: 3 }}>
          {avgMonthly > 0 ? <>On average you save <b className="s-ink">{ugx(avgMonthly)}</b> a month.</> : 'Your average will show here once monthly savings are recorded.'}
        </p>
      </div>

      {goals.map(g => {
        const target = Number(g.targetAmount) || 0
        const pct = target ? Math.min(100, (savingsBalance / target) * 100) : 0
        const remaining = Math.max(0, target - savingsBalance)
        const due = g.targetDate ? new Date(g.targetDate) : null
        const monthsLeft = due ? monthsBetween(new Date(), due) : 0
        const perMonth = due && monthsLeft > 0 ? remaining / monthsLeft : null
        const etaMonths = avgMonthly > 0 ? Math.ceil(remaining / avgMonthly) : null
        return (
          <div key={g.id} className="s-card" style={{ padding: 16 }}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2"><Target size={17} className="s-brown" /><span className="s-ink" style={{ fontWeight: 700 }}>{g.title}</span></div>
                <div className="s-muted" style={{ fontSize: 12.5, marginTop: 2 }}>Target {ugx(target)}{due ? ` by ${due.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}` : ''}</div>
              </div>
              <button className="s-btn s-btn-ghost" style={{ padding: 7 }} aria-label="Remove plan" onClick={() => deleteGoal(g.id).then(load).catch(e => setError(e.message))}><Trash2 size={15} /></button>
            </div>
            <div className="s-bar-track" style={{ marginTop: 12 }}><div className="s-bar-fill" style={{ width: `${pct}%` }} /></div>
            <div className="flex justify-between" style={{ fontSize: 12.5, marginTop: 6 }}>
              <span className="s-ink">{pct.toFixed(0)}% reached</span>
              <span className="s-muted">{remaining > 0 ? `${ugx(remaining)} to go` : 'Goal reached'}</span>
            </div>
            {remaining > 0 && (
              <p className="s-muted" style={{ fontSize: 13, marginTop: 8 }}>
                {perMonth !== null && <>Save <b className="s-ink">{ugx(Math.ceil(perMonth))}</b> a month to reach it on time. </>}
                {due && monthsLeft === 0 && <>The target date has arrived. </>}
                {etaMonths !== null && <>At your current pace you will reach it in about <b className="s-ink">{etaMonths} month{etaMonths === 1 ? '' : 's'}</b>.</>}
              </p>
            )}
          </div>
        )
      })}

      <form onSubmit={save} className="s-card" style={{ padding: 16 }}>
        <div className="s-ink" style={{ fontWeight: 700, marginBottom: 10 }}>New savings plan</div>
        <div className="grid gap-3 md:grid-cols-3">
          <div><span className="s-label">What are you saving for?</span><input className="s-input" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. School fees, a cow" /></div>
          <div><span className="s-label">Target amount (UGX)</span><input type="number" min="1" className="s-input" value={form.targetAmount} onChange={e => setForm({ ...form, targetAmount: e.target.value })} /></div>
          <div><span className="s-label">By when? (optional)</span><input type="date" className="s-input" value={form.targetDate} onChange={e => setForm({ ...form, targetDate: e.target.value })} /></div>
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
          You will add <b className="s-ink">{ugx(calcTotal)}</b>, making a balance of <b className="s-ink">{ugx(savingsBalance + calcTotal)}</b>
          {' '}— enough for <b className="s-ink">{Math.floor(calcTotal / SHARE_PRICE)}</b> more share{Math.floor(calcTotal / SHARE_PRICE) === 1 ? '' : 's'} at {ugx(SHARE_PRICE)} each.
        </p>
      </div>
    </div>
  )
}

export default function MemberPortal() {
  const { member: session, logout } = useMemberSession()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('overview')
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    try {
      const d = await getPortalData(session.memberId)
      if (!d.member) { logout('Your member record could not be found. Please contact the admin.'); return }
      setData(d); setError('')
    } catch (e) { setError(e.message) } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [session.memberId])

  const savingsBalance = Number(data?.savings?.savingAmount) || 0
  const shareCount = Number(data?.shares?.shareCount ?? data?.member?.noOfShares) || 0

  const download = () => generateMemberStatementPDF({
    member: data.member, shares: data.shares, savings: data.savings, investor: data.investor,
    yearlySavings: data.yearlySavings, transactions: data.transactions,
  })

  const tabs = [
    { key: 'overview', label: 'Overview' },
    { key: 'statement', label: 'Statement' },
    { key: 'plan', label: 'Savings plan' },
  ]

  return (
    <div className="s-wrap" style={{ paddingTop: 16, paddingBottom: 24 }}>
      <div className="s-hero">
        <div className="flex items-center gap-3">
          {data?.member?.photo
            ? <img className="s-avatar" src={data.member.photo} alt="" />
            : <div className="s-avatar flex items-center justify-center" style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: 22 }}>{(session.memberName || '?').charAt(0)}</div>}
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="s-hero-muted" style={{ fontSize: 12.5 }}>Welcome back</div>
            <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: 21, lineHeight: 1.15, overflow: 'hidden', textOverflow: 'ellipsis' }}>{data?.member?.name || session.memberName}</div>
            <div className="s-hero-muted" style={{ fontSize: 12, fontFamily: 'ui-monospace, monospace', letterSpacing: '.06em' }}>{session.accessCode}</div>
          </div>
          <button onClick={load} className="s-btn" style={{ padding: 8, background: 'rgba(255,255,255,0.14)', color: '#fff' }} aria-label="Refresh"><RefreshCw size={16} className={loading ? 's-spin' : ''} /></button>
          <button onClick={() => logout()} className="s-btn" style={{ padding: '8px 12px', background: 'rgba(255,255,255,0.14)', color: '#fff', fontSize: 13 }}><LogOut size={15} /> Log out</button>
        </div>
      </div>

      <Link to="/news" className="s-card" style={{ marginTop: 12, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none' }}>
        <span style={{ width: 38, height: 38, borderRadius: 11, background: 'var(--s-brown-100)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Megaphone size={18} className="s-brown" /></span>
        <span style={{ flex: 1 }}><span className="s-ink" style={{ display: 'block', fontWeight: 700 }}>SACCO news & updates</span><span className="s-muted" style={{ fontSize: 12.5 }}>Latest announcements, photos and videos</span></span>
        <ChevronRight size={18} className="s-muted" />
      </Link>

      <div className="s-tabs" style={{ marginTop: 14 }}>
        {tabs.map(t => <button key={t.key} className={`s-tab ${tab === t.key ? 'active' : ''}`} onClick={() => setTab(t.key)}>{t.label}</button>)}
      </div>

      <div style={{ marginTop: 14 }}>
        {error && <div className="s-alert s-alert-error" style={{ marginBottom: 12 }}>{error}</div>}
        {!data && loading && <div className="s-empty"><Loader2 size={22} className="s-spin" /></div>}
        {data && tab === 'overview' && <Overview data={data} savingsBalance={savingsBalance} shareCount={shareCount} />}
        {data && tab === 'statement' && <Statement data={data} onDownload={download} />}
        {data && tab === 'plan' && <Planning memberId={session.memberId} savingsBalance={savingsBalance} yearlySavings={data.yearlySavings} />}
      </div>
    </div>
  )
}
