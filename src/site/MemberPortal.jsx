import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LogOut, Wallet, PieChart, TrendingUp, Sprout, RefreshCw, Megaphone, ChevronRight, LayoutDashboard, FileText, Target, ListChecks, UserRound, ArrowDownLeft, ArrowUpRight, MessageCircle, Repeat } from 'lucide-react'
import { useMemberSession } from './useMemberSession'
import { getPortalData, savedPortalData, authenticatorStatus, authenticatorStart, authenticatorConfirm, authenticatorRemove } from './memberApi'
import { QRCodeSVG } from 'qrcode.react'
import { sheetMonths } from './memberLedger'
import { orderStatus, isOpenOrder } from './MoneyOrders'
import MemberStatement from './MemberStatement'
import SavingsPlans from './SavingsPlans'
import { DeleteMyAccount } from './DeleteAccount'
import { useLiveRefresh } from './useLiveRefresh'
import { formatUGXShort as ugx } from './imageUtils'

const SHARE_PRICE = 100000
const ORDER_NAME = { deposit: 'Deposit', withdrawal: 'Withdrawal', transfer: 'Savings to shares' }
const dayOf = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const isPhase = (i) => i.investmentPhase !== 'Pioneer'

function PhaseCard({ inv }) {
  const paid = Number(inv.investmentAmount) || 0
  const target = Number(inv.programAmount) || 0
  const balance = Math.max(0, target - paid)
  const pioneer = !isPhase(inv)
  return (
    <div className="s-card" style={{ padding: 16 }}>
      <div className="flex items-center gap-2">
        <Sprout size={18} className="s-green" />
        <span className="s-ink" style={{ fontWeight: 700, flex: 1 }}>{pioneer ? 'Pioneer member' : `${inv.investmentPhase || 'Investment club'} · ${inv.investorType || 'Investor'}`}</span>
        {target > 0 && <span className={`s-pill ${balance ? 's-pill-amber' : 's-pill-green'}`}>{balance ? 'In progress' : 'Fully paid'}</span>}
      </div>
      {inv.name?.includes(' & ') && <div className="s-muted" style={{ fontSize: 12.5, marginTop: 4 }}>Held together by {inv.name}</div>}
      {target > 0 && <div className="s-bar-track" style={{ marginTop: 12 }}><div className="s-bar-fill" style={{ width: `${Math.min(100, (paid / target) * 100)}%` }} /></div>}
      <div className="grid grid-cols-3 gap-2" style={{ marginTop: 10, fontSize: 13 }}>
        <div><div className="s-stat-label">Paid</div><div className="s-green" style={{ fontWeight: 700 }}>{ugx(paid)}</div></div>
        <div><div className="s-stat-label">Target</div><div className="s-ink" style={{ fontWeight: 700 }}>{target ? ugx(target) : '—'}</div></div>
        <div><div className="s-stat-label">Balance</div><div className="s-ink" style={{ fontWeight: 700 }}>{target ? ugx(balance) : '—'}</div></div>
      </div>
      {pioneer && <div className="s-muted" style={{ fontSize: 12.5, marginTop: 8 }}>This money is already part of your shares.</div>}
      {!pioneer && balance > 0 && <Link to={`/chat?do=deposit&phase=${inv.id}`} className="s-btn s-btn-ghost" style={{ marginTop: 12, width: '100%' }}><ArrowDownLeft size={16} /> Pay for this phase</Link>}
    </div>
  )
}

function OrderList({ orders }) {
  return (
    <div className="grid">
      {orders.map(o => {
        const [status, pill] = orderStatus(o)
        return (
          <Link key={o.id} to="/chat" className="s-line-row">
            <span style={{ minWidth: 0, flex: 1 }}>
              <span className="s-ink" style={{ display: 'block', fontWeight: 600, fontSize: 14 }}>{ORDER_NAME[o.kind]} · {ugx(o.amount)}</span>
              <span className="s-muted" style={{ fontSize: 12.5 }}>{o.label} · {dayOf(o.createdAt)}{o.status === 'rejected' && o.reason ? ` · ${o.reason}` : ''}</span>
            </span>
            <span className={`s-pill ${pill}`} style={{ flexShrink: 0 }}>{status}</span>
          </Link>
        )
      })}
    </div>
  )
}

// The twelve months of a financial year; each one opens its statement
function MonthGrid({ data, onMonth }) {
  const { yearlySavings, records } = data
  const labelOf = (y) => records.find(r => r.id === y.memberId)?.label || ''
  const [yearId, setYearId] = useState('')
  const row = yearlySavings.find(y => y.id === yearId) || yearlySavings[0]
  if (!row) return <div className="s-empty">No monthly payments recorded yet.</div>
  const months = sheetMonths(row, labelOf(row))
  const max = Math.max(...months.map(m => m.amount), 1)
  return (
    <>
      <div className="flex items-center justify-between gap-2" style={{ marginBottom: 12 }}>
        <div className="s-ink" style={{ fontWeight: 700 }}>Paid each month</div>
        {yearlySavings.length > 1 && (
          <select className="s-input" aria-label="Account" style={{ width: 'auto', padding: '6px 10px', fontSize: 13 }} value={row.id} onChange={e => setYearId(e.target.value)}>
            {yearlySavings.map(y => <option key={y.id} value={y.id}>{labelOf(y) ? `${labelOf(y)} (${y.year})` : y.year}</option>)}
          </select>
        )}
      </div>
      <div className="s-months">
        {months.map(m => (
          <button key={m.date} className={`s-month ${m.amount > 0 ? 'paid' : ''}`} onClick={() => onMonth(m.date)} aria-label={`${m.label}: ${ugx(m.amount)}. Open statement`}>
            <span className="s-muted" style={{ fontSize: 11.5, fontWeight: 600 }}>{m.label}</span>
            <span className="s-ink" style={{ fontWeight: 700, fontSize: 14 }}>{m.amount ? Math.round(m.amount).toLocaleString('en-US') : '—'}</span>
            <span className="s-month-bar"><span style={{ width: `${Math.max(0, (m.amount / max) * 100)}%` }} /></span>
          </button>
        ))}
      </div>
    </>
  )
}

// Each financial year: the member's categories in it (Saving member, Pioneer, Investor)
// and the money they have put into each
const CATEGORY_PILL = { 'Saving Member': 's-pill-green', Pioneer: 's-pill-amber', Investor: 's-pill-sky' }
const categoryName = (c) => (c === 'Saving Member' ? 'Saving member' : c)

function YearLine({ title, sub, amount, strong }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '9px 0', borderTop: '1px solid var(--s-line)' }}>
      <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
        <span className="s-ink" style={{ display: 'block', fontWeight: strong ? 700 : 600, fontSize: 14 }}>{title}</span>
        {sub && <span className="s-muted" style={{ display: 'block', fontSize: 12.5 }}>{sub}</span>}
      </span>
      <span className={strong ? 's-green' : 's-ink'} style={{ fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0, fontSize: 14 }}>{amount}</span>
    </div>
  )
}

function PhaseLine({ inv }) {
  const paid = Number(inv.investmentAmount) || 0
  const target = Number(inv.programAmount) || 0
  if (!isPhase(inv)) {
    return <YearLine title="Pioneer" sub={`Part of your shares${target ? ` · target ${ugx(target)}` : ''}`} amount={ugx(paid)} />
  }
  const name = `${inv.investmentPhase || 'Investment club'} · ${inv.investorType || 'Investor'}`
  return <YearLine title={`Investor: ${name}`} sub={`${target ? `Paid ${ugx(paid)} of ${ugx(target)}` : 'Paid so far'}${inv.name?.includes(' & ') ? ` · with ${inv.name}` : ''}`} amount={ugx(paid)} />
}

function FinancialYears({ data }) {
  const { records, investments } = data
  const ids = new Set(records.map(r => r.id))
  const loose = investments.filter(i => !ids.has(i.memberId)) // held under a partner's record
  return (
    <div className="grid gap-3">
      <div className="s-ink" style={{ fontWeight: 700, fontSize: 16, marginTop: 4 }}>My financial years</div>
      {records.map(r => {
        const phases = investments.filter(i => i.memberId === r.id)
        const cats = [...new Set([...(r.category || []), ...(phases.some(isPhase) ? ['Investor'] : []), ...(phases.some(i => !isPhase(i)) ? ['Pioneer'] : [])])]
        const phaseMoney = phases.filter(isPhase).reduce((s, i) => s + (Number(i.investmentAmount) || 0), 0)
        const total = r.savings + r.shares * SHARE_PRICE + phaseMoney
        return (
          <div key={r.id} className="s-card" style={{ padding: '14px 16px 6px' }}>
            <div className="s-ink" style={{ fontWeight: 700, fontSize: 15.5 }}>{r.label}{r.year ? <span className="s-muted" style={{ fontWeight: 500 }}> · {r.year}</span> : ''}</div>
            <div className="flex gap-2" style={{ flexWrap: 'wrap', margin: '8px 0 6px' }}>
              {cats.map(c => <span key={c} className={`s-pill ${CATEGORY_PILL[c] || 's-pill-green'}`}>{categoryName(c)}</span>)}
            </div>
            <div>
              <YearLine title="Savings" sub={r.paidIn ? `Paid in monthly this year: ${ugx(r.paidIn)}` : 'Savings balance'} amount={ugx(r.savings)} />
              <YearLine title="Shares" sub={`${r.shares} share${r.shares === 1 ? '' : 's'} at ${ugx(SHARE_PRICE)}`} amount={ugx(r.shares * SHARE_PRICE)} />
              {phases.map(inv => <PhaseLine key={inv.id} inv={inv} />)}
              {r.admin > 0 && <YearLine title="Admin fee" sub="Paid to the SACCO" amount={ugx(r.admin)} />}
              <YearLine title="Total in this year" sub="Savings, shares and investments" amount={ugx(total)} strong />
            </div>
          </div>
        )
      })}
      {loose.length > 0 && (
        <div className="s-card" style={{ padding: '14px 16px 6px' }}>
          <div className="s-ink" style={{ fontWeight: 700 }}>Investments held with a partner</div>
          <div style={{ marginTop: 8 }}>{loose.map(inv => <PhaseLine key={inv.id} inv={inv} />)}</div>
        </div>
      )}
    </div>
  )
}

const Stat = ({ icon: Icon, label, value, sub, onClick }) => (
  <button className="s-stat s-stat-btn" onClick={onClick}>
    <span className="s-stat-label flex items-center gap-1"><Icon size={14} /> {label}</span>
    <span className="s-stat-value">{value}</span>
    <span className="s-muted" style={{ fontSize: 12.5 }}>{sub}</span>
  </button>
)

function Dashboard({ data, go }) {
  const { investments, savingsBalance, shareCount, canWithdraw, orders } = data
  const phaseMoney = investments.filter(isPhase).reduce((s, i) => s + (Number(i.investmentAmount) || 0), 0)
  const open = orders.filter(isOpenOrder)
  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-2 gap-3">
        <Stat icon={Wallet} label="Savings balance" value={ugx(savingsBalance)} sub={`Can withdraw ${ugx(canWithdraw)}`} onClick={() => go('statement')} />
        <Stat icon={PieChart} label="Shares" value={shareCount} sub={`Worth ${ugx(shareCount * SHARE_PRICE)}`} onClick={() => go('shares')} />
        <Stat icon={Sprout} label="Phase money" value={ugx(phaseMoney)} sub={phaseMoney ? 'Paid so far' : 'None yet'} onClick={() => go('shares')} />
        <Stat icon={TrendingUp} label="Total" value={ugx(savingsBalance + shareCount * SHARE_PRICE + phaseMoney)} sub="Savings, shares and phases" onClick={() => go('statement')} />
      </div>

      {open.length > 0 && (
        <div className="s-card" style={{ padding: '14px 16px 4px' }}>
          <div className="s-ink" style={{ fontWeight: 700 }}>Open orders</div>
          <OrderList orders={open} />
        </div>
      )}

      <FinancialYears data={data} />

      <div className="s-card" style={{ padding: 16 }}><MonthGrid data={data} onMonth={d => go('statement', d)} /></div>

      <Link to="/news" className="s-card s-row-link">
        <span className="s-order-icon"><Megaphone size={17} /></span>
        <span style={{ flex: 1 }}><span className="s-ink" style={{ display: 'block', fontWeight: 700 }}>SACCO news & updates</span><span className="s-muted" style={{ fontSize: 12.5 }}>Latest announcements, photos and videos</span></span>
        <ChevronRight size={18} className="s-muted" />
      </Link>
    </div>
  )
}

function Shares({ data }) {
  const { records, investments, shareCount, savingsBalance } = data
  const right = { textAlign: 'right' }
  return (
    <div className="grid gap-3">
      <div className="s-card" style={{ padding: 18 }}>
        <div className="s-stat-label">Your shares</div>
        <div className="s-stat-value" style={{ fontSize: 34 }}>{shareCount}</div>
        <div className="s-muted" style={{ fontSize: 13.5 }}>Worth {ugx(shareCount * SHARE_PRICE)} at {ugx(SHARE_PRICE)} each</div>
        <div className="grid grid-cols-2 gap-2" style={{ marginTop: 14 }}>
          <Link to="/chat?do=shares" className="s-btn s-btn-primary"><PieChart size={16} /> Buy shares</Link>
          <Link to="/chat?do=transfer" className="s-btn s-btn-ghost"><Repeat size={16} /> Use savings</Link>
        </div>
      </div>
      <div className="s-card" style={{ overflowX: 'auto' }}>
        <table className="s-table">
          <thead><tr><th>Account</th><th style={right}>Shares</th><th style={right}>Savings</th></tr></thead>
          <tbody>
            {records.map(r => <tr key={r.id}><td>{r.label}</td><td style={right}>{r.shares}</td><td style={right}>{ugx(r.savings)}</td></tr>)}
            {records.length > 1 && <tr><td><b>Total</b></td><td style={right}><b>{shareCount}</b></td><td style={right}><b>{ugx(savingsBalance)}</b></td></tr>}
          </tbody>
        </table>
      </div>
      {investments.map(inv => <PhaseCard key={inv.id} inv={inv} />)}
    </div>
  )
}

const ISSUER = "JB's Team 100 SACCO"

// Link an authenticator app, so a forgotten password can be reset with its code instead of an email
function Authenticator() {
  const [state, setState] = useState(null) // { login, ready }
  const [setup, setSetup] = useState(null) // { secret, email }
  const [otp, setOtp] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { authenticatorStatus().then(setState, () => setState(null)) }, [])
  const run = async (fn) => { setBusy(true); setError(''); try { await fn() } catch (x) { setError(x.message) } finally { setBusy(false) } }
  if (!state) return null

  const uri = setup && `otpauth://totp/${encodeURIComponent(ISSUER + ':' + setup.email)}?secret=${setup.secret}&issuer=${encodeURIComponent(ISSUER)}&digits=6&period=30`
  return (
    <div className="s-card" style={{ padding: 16, marginTop: 14 }}>
      <div className="s-ink" style={{ fontWeight: 700 }}>Authenticator app</div>
      {!state.login ? (
        <p className="s-muted" style={{ fontSize: 13.5, marginTop: 6 }}>Sign up with your email and a password first. Then you can link an authenticator app here.</p>
      ) : state.ready ? (
        <>
          <p className="s-muted" style={{ fontSize: 13.5, marginTop: 6 }}>Linked. If you forget your password, press Forgot password? and choose Use my authenticator app.</p>
          {error && <div className="s-alert s-alert-error" style={{ marginTop: 10 }}>{error}</div>}
          <button className="s-btn s-btn-ghost" style={{ width: '100%', marginTop: 12 }} disabled={busy}
            onClick={() => window.confirm('Remove the authenticator app from your account?') && run(async () => setState({ ...state, ...(await authenticatorRemove()) }))}>Remove it</button>
        </>
      ) : !setup ? (
        <>
          <p className="s-muted" style={{ fontSize: 13.5, marginTop: 6 }}>Use Google Authenticator or Microsoft Authenticator to reset your password if you forget it, without waiting for an email.</p>
          {error && <div className="s-alert s-alert-error" style={{ marginTop: 10 }}>{error}</div>}
          <button className="s-btn s-btn-primary" style={{ width: '100%', marginTop: 12 }} disabled={busy} onClick={() => run(async () => setSetup(await authenticatorStart()))}>Set up</button>
        </>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); run(async () => { await authenticatorConfirm(otp); setSetup(null); setOtp(''); setState({ ...state, ready: true }) }) }}>
          <p className="s-muted" style={{ fontSize: 13.5, margin: '6px 0 12px' }}>1. In the app, add an account and scan this code. On this phone, press Open in my app instead.</p>
          <div style={{ background: '#fff', padding: 10, width: 'fit-content', margin: '0 auto', borderRadius: 10 }}><QRCodeSVG value={uri} size={168} /></div>
          <a href={uri} className="s-btn s-btn-ghost" style={{ width: '100%', marginTop: 10 }}>Open in my app</a>
          <p className="s-muted" style={{ fontSize: 12.5, marginTop: 10, textAlign: 'center' }}>Or type this key: <span className="s-ink" style={{ fontFamily: 'ui-monospace, monospace', wordBreak: 'break-all' }}>{setup.secret.match(/.{1,4}/g).join(' ')}</span></p>
          <p className="s-muted" style={{ fontSize: 13.5, margin: '12px 0 6px' }}>2. Type the 6-digit code the app shows.</p>
          <input className="s-input" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, ''))} placeholder="123456" aria-label="Code from the app" />
          {error && <div className="s-alert s-alert-error" style={{ marginTop: 10 }}>{error}</div>}
          <button className="s-btn s-btn-primary" style={{ width: '100%', marginTop: 12 }} disabled={busy || otp.length !== 6}>Link the app</button>
          <button type="button" className="s-link" style={{ background: 'none', border: 0, cursor: 'pointer', marginTop: 10, display: 'block', marginInline: 'auto' }} onClick={() => { setSetup(null); setOtp(''); setError('') }}>Cancel</button>
        </form>
      )}
    </div>
  )
}

function Details({ data, session }) {
  const m = data.member
  const rows = [['Name', m.name], ['Member number', session.memberNumber || session.accessCode], ['Phone', m.phone], ['NIN', m.nin], ['Accounts', data.records.map(r => r.label).join(', ')]]
  return (
    <div className="s-card" style={{ padding: 16 }}>
      {rows.map(([k, v]) => <div key={k} className="s-order-row" style={{ padding: '9px 0' }}><span className="s-muted">{k}</span><span className="s-ink">{v || 'Not recorded'}</span></div>)}
      <Link to="/chat?do=details" className="s-btn s-btn-ghost" style={{ width: '100%', marginTop: 12 }}><MessageCircle size={16} /> Ask to change my details</Link>
      <Authenticator />
      <DeleteMyAccount />
    </div>
  )
}

const TABS = [
  ['overview', 'Dashboard', LayoutDashboard], ['shares', 'Shares', PieChart], ['statement', 'Statement', FileText],
  ['plan', 'Savings plan', Target], ['orders', 'Orders', ListChecks], ['details', 'My details', UserRound],
]

export default function MemberPortal() {
  const { member: session, logout } = useMemberSession()
  const [data, setData] = useState(savedPortalData) // offline first: the saved copy shows at once
  const [error, setError] = useState('')
  const [tab, setTab] = useState('overview')
  const [month, setMonth] = useState('')
  const [loading, setLoading] = useState(true)

  // quiet: a background refresh, so nothing on screen changes until the new data is in
  const load = async (quiet = false) => {
    if (quiet !== true) setLoading(true)
    try {
      const d = await getPortalData()
      if (!d.member) { logout('Your member record could not be found. Please contact the SACCO office.'); return }
      setData(d); setError('')
    } catch (e) { setError(e.message) } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [session.memberId])
  useLiveRefresh(() => load(true), 30000) // balances and orders confirmed by staff show without a manual refresh

  const go = (key, date = '') => { setMonth(date); setTab(key); window.scrollTo({ top: 0 }) }
  const openOrders = (data?.orders || []).filter(isOpenOrder).length
  const name = data?.member?.name || session.memberName || ''

  return (
    <div className="s-wrap s-member" style={{ paddingTop: 16, paddingBottom: 24 }}>
      <div className="s-card s-profile">
        <div className="flex items-center gap-3" style={{ minWidth: 0, flex: '1 1 280px' }}>
          {data?.member?.photo
            ? <img className="s-profile-photo" src={data.member.photo} alt="" />
            : <div className="s-profile-photo">{(name || '?').charAt(0)}</div>}
          <div style={{ minWidth: 0, flex: 1 }}>
            <h1 className="s-profile-name">{name}</h1>
            <div className="s-muted" style={{ fontSize: 13, fontFamily: 'ui-monospace, monospace', letterSpacing: '.05em' }}>{session.memberNumber || session.accessCode}</div>
          </div>
          <button onClick={load} className="s-btn s-btn-ghost" style={{ padding: 9 }} aria-label="Refresh"><RefreshCw size={16} className={loading ? 's-spin' : ''} /></button>
          <button onClick={() => logout()} className="s-btn s-btn-ghost" style={{ padding: 9 }} aria-label="Log out"><LogOut size={16} /></button>
        </div>
        <div className="s-profile-actions">
          <Link to="/chat?do=deposit" className="s-btn s-btn-primary"><ArrowDownLeft size={17} /> Deposit</Link>
          <Link to="/chat?do=withdraw" className="s-btn s-btn-brown"><ArrowUpRight size={17} /> Withdraw</Link>
        </div>
      </div>

      <div className="s-portal">
        <nav className="s-side" aria-label="My account">
          {TABS.map(([key, label, Icon]) => (
            <button key={key} className={`s-side-item ${tab === key ? 'active' : ''}`} aria-current={tab === key ? 'page' : undefined} onClick={() => go(key)}>
              <Icon size={17} /> <span>{label}</span>
              {key === 'orders' && openOrders > 0 && <span className="s-side-count">{openOrders}</span>}
            </button>
          ))}
        </nav>
        <div style={{ minWidth: 0 }}>
          {error && <div className="s-alert s-alert-error" style={{ marginBottom: 12 }}>{error}</div>}
          
          {data && tab === 'overview' && <Dashboard data={data} go={go} />}
          {data && tab === 'shares' && <Shares data={data} />}
          {data && tab === 'statement' && <MemberStatement key={month} data={data} memberNumber={session.memberNumber || session.accessCode} initialDate={month} />}
          {data && tab === 'plan' && <SavingsPlans memberId={session.memberId} savingsBalance={data.savingsBalance} transactions={data.transactions} />}
          {data && tab === 'orders' && (
            <div className="s-card" style={{ padding: '14px 16px 4px' }}>
              <div className="s-ink" style={{ fontWeight: 700 }}>Your orders</div>
              {data.orders.length ? <OrderList orders={data.orders} /> : <div className="s-empty">No orders yet. Deposits and withdrawals you order in the chat are listed here.</div>}
            </div>
          )}
          {data && tab === 'details' && <Details data={data} session={session} />}
        </div>
      </div>
    </div>
  )
}
