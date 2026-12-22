// Deposits, withdrawals and share purchases ordered in the chat: the order card shown in
// the conversation (member and admin side) and the form a member fills in to place one.
import { useEffect, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, PieChart, Repeat, Loader2, X, Check, Minus, Plus } from 'lucide-react'
import { getPortalData, placeOrder, stepOrder, orderAccount, orderPayTo, orderConfirm, orderReject } from './memberApi'
import { formatUGXShort as ugx } from './imageUtils'

const SHARE_PRICE = 100000
const METHODS = ['MTN Mobile Money', 'Airtel Money', 'Bank', 'Cash']
const KIND = {
  deposit: { title: 'Deposit order', Icon: ArrowDownLeft },
  withdrawal: { title: 'Withdrawal order', Icon: ArrowUpRight },
  transfer: { title: 'Savings to shares', Icon: Repeat },
}
export const ORDER_BUTTONS = [
  { key: 'deposit', label: 'Deposit', Icon: ArrowDownLeft },
  { key: 'withdraw', label: 'Withdraw', Icon: ArrowUpRight },
  { key: 'shares', label: 'Buy shares', Icon: PieChart },
  { key: 'transfer', label: 'Savings to shares', Icon: Repeat },
]
export const isOpenOrder = (o) => ['new', 'pay', 'check', 'paid'].includes(o.status)
// The admin still has something to do on these
export const needsAdmin = (o) => ['new', 'check'].includes(o.status)

export function orderStatus(o) {
  switch (o.status) {
    case 'new': return ['Waiting for payment details', 's-pill-amber']
    case 'pay': return ['Waiting for payment', 's-pill-amber']
    case 'check': return ['Being checked', 's-pill-amber']
    case 'paid': return ['Money sent', 's-pill-green']
    case 'done': return ['Completed', 's-pill-green']
    case 'rejected': return ['Not approved', 's-pill-red']
    default: return ['Cancelled', 's-pill-brown']
  }
}

const Row = ({ label, children }) => (
  <div className="s-order-row"><span className="s-muted">{label}</span><span className="s-ink">{children}</span></div>
)

// Last 9 digits, as the database compares phone numbers
const phoneKey = (s) => String(s || '').replace(/\D/g, '').slice(-9)

// Before money goes out: is "Send to" a number the SACCO already had for this member?
// Someone who knows a member's phone or a receipt can sign up as them and order a payout elsewhere.
function PayoutCheck({ order, account }) {
  const phones = account.phones || []
  const shown = phones.map(p => '0' + p).join(', ')
  const signUp = account.signUp
  const sendTo = phoneKey(order.destination)
  const known = order.method === 'Cash' || order.method === 'Bank' || (sendTo.length === 9 && phones.includes(sendTo))
  return (
    <>
      <div className="s-order-effect">
        <Row label="Phone on file">{shown || 'None'}</Row>
      </div>
      {!known && (
        <div className="s-alert s-alert-error">
          {phones.length ? 'Send to is not the phone number on file.' : 'There is no phone number on file for this member.'} Call the member
          {phones.length ? ` on ${shown}` : ''} and make sure it is really them before sending money.
        </div>
      )}
      {order.method === 'Bank' && <div className="s-alert s-alert-error">Check the bank account belongs to this member before sending.</div>}
      {signUp && (
        <div className="s-alert s-alert-error">
          This member number was given automatically at sign-up on {new Date(signUp.at).toLocaleDateString()} ({signUp.reason}). Make sure the person is really this member.
        </div>
      )}
    </>
  )
}

export function OrderCard({ order, side, mine, onDone, payDetails = [] }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { title, Icon } = KIND[order.kind]
  const [status, pill] = orderStatus(order)
  const run = async (fn) => {
    if (busy) return
    setBusy(true); setError('')
    try { await fn(); await onDone() } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  const Actions = side === 'admin' ? AdminActions : MemberActions
  return (
    <div className={`s-order ${mine ? 'me' : ''}`}>
      <div className="flex items-center gap-2">
        <span className="s-order-icon"><Icon size={16} /></span>
        <span className="s-ink" style={{ fontWeight: 700, fontSize: 14, flex: 1 }}>{title}</span>
        <span className={`s-pill ${pill}`}>{status}</span>
      </div>
      <div className="s-order-amount">{ugx(order.amount)}</div>
      <Row label={order.kind === 'transfer' ? 'Buys' : 'For'}>{order.label}</Row>
      {order.kind !== 'transfer' && <Row label="By">{order.method}</Row>}
      {order.destination && <Row label="Send to">{order.destination}</Row>}
      {order.payTo && <Row label="Pay to">{order.payTo}</Row>}
      {order.tid && <Row label={order.method === 'Cash' ? 'Receipt' : 'Transaction ID'}>{order.tid}</Row>}
      {order.note && <Row label={order.kind === 'withdrawal' ? 'Reason' : 'Note'}>{order.note}</Row>}
      {order.status === 'rejected' && <div className="s-alert s-alert-error" style={{ marginTop: 8 }}>{order.reason}</div>}
      <Actions order={order} busy={busy} run={run} payDetails={payDetails} />
      {error && <div className="s-alert s-alert-error" style={{ marginTop: 8 }}>{error}</div>}
    </div>
  )
}

function MemberActions({ order, busy, run }) {
  const [tid, setTid] = useState('')
  const cancellable = ['new', 'pay'].includes(order.status) || (order.status === 'check' && (order.kind !== 'deposit' || order.method === 'Cash'))
  const cancel = () => { if (window.confirm('Cancel this order?')) run(() => stepOrder(order.id, 'cancel')) }
  return (
    <>
      {order.status === 'new' && <p className="s-order-hint">The SACCO will send you where to pay. It will show here.</p>}
      {order.status === 'pay' && (
        <form className="s-order-form" onSubmit={e => { e.preventDefault(); run(() => stepOrder(order.id, 'paid', tid)) }}>
          <label className="s-label" htmlFor={`tid-${order.id}`}>Transaction ID from your payment message</label>
          <input id={`tid-${order.id}`} className="s-input" value={tid} onChange={e => setTid(e.target.value)} maxLength={60} required />
          <button className="s-btn s-btn-primary" disabled={busy || tid.trim().length < 4}>{busy ? <Loader2 size={16} className="s-spin" /> : <Check size={16} />} I have paid</button>
        </form>
      )}
      {order.status === 'paid' && (
        <button className="s-btn s-btn-primary" style={{ width: '100%', marginTop: 10 }} disabled={busy} onClick={() => run(() => stepOrder(order.id, 'received'))}>
          {busy ? <Loader2 size={16} className="s-spin" /> : <Check size={16} />} I have received the money
        </button>
      )}
      {cancellable && <button className="s-order-cancel" disabled={busy} onClick={cancel}>Cancel order</button>}
    </>
  )
}

function AdminActions({ order, busy, run, payDetails }) {
  const [account, setAccount] = useState(null)
  const [failed, setFailed] = useState('')
  const [details, setDetails] = useState(order.payTo || '')
  const [record, setRecord] = useState(order.recordId || '')
  const [free, setFree] = useState('')
  const [ref, setRef] = useState('')
  const [reason, setReason] = useState('')
  const checking = order.status === 'check'

  useEffect(() => {
    if (!checking) return
    orderAccount(order.id).then(setAccount).catch(e => setFailed(e.message))
  }, [order.id, checking])

  if (!['new', 'pay', 'check'].includes(order.status)) return null
  const decline = () => run(async () => {
    if (!reason.trim()) throw new Error('Write the reason first. The member will see it.')
    await orderReject(order.id, reason)
  })
  const reasonField = (
    <div>
      <label className="s-label" htmlFor={`why-${order.id}`}>Reason</label>
      <input id={`why-${order.id}`} className="s-input" value={reason} onChange={e => setReason(e.target.value)} maxLength={500} placeholder={checking ? 'e.g. Payment seen on the phone' : 'Needed only to decline'} />
    </div>
  )

  if (!checking) {
    return (
      <div className="s-order-form">
        <form className="s-order-form" style={{ marginTop: 0 }} onSubmit={e => { e.preventDefault(); run(() => orderPayTo(order.id, details)) }}>
          <label className="s-label" htmlFor={`pay-${order.id}`}>Where should the member pay?</label>
          <input id={`pay-${order.id}`} className="s-input" list={`list-${order.id}`} value={details} onChange={e => setDetails(e.target.value)} maxLength={300} placeholder="Number, merchant code or account, and name" />
          <datalist id={`list-${order.id}`}>{payDetails.map(d => <option key={d} value={d} />)}</datalist>
          <button className="s-btn s-btn-primary" disabled={busy || details.trim().length < 3}>{order.status === 'new' ? 'Send payment details' : 'Send again'}</button>
        </form>
        {reasonField}
        <button className="s-btn s-btn-danger" disabled={busy} onClick={decline}>Decline</button>
      </div>
    )
  }

  const records = account?.records || []
  const picked = records.find(r => r.id === record) || records.find(r => r.id === order.memberId)
  const total = (k) => records.reduce((s, r) => s + Number(r[k]), 0)
  const amount = Number(order.amount)
  const cash = order.method === 'Cash'
  const canWithdraw = total('withdrawable')
  const confirm = (e) => {
    e.preventDefault()
    run(() => orderConfirm(order.id, {
      reason, ref,
      record: order.kind !== 'withdrawal' && order.purpose !== 'phase' ? picked?.id : null,
      free: order.kind === 'deposit' && order.purpose === 'savings' ? Number(free) || 0 : 0,
    }))
  }
  if (failed) return <div className="s-alert s-alert-error" style={{ marginTop: 8 }}>{failed}</div>
  if (!account) return <div style={{ padding: 10, textAlign: 'center' }}><Loader2 size={18} className="s-spin s-muted" /></div>

  return (
    <form className="s-order-form" onSubmit={confirm}>
      {order.kind !== 'withdrawal' && order.purpose !== 'phase' && records.length > 1 && (
        <div>
          <label className="s-label" htmlFor={`acc-${order.id}`}>Account</label>
          <select id={`acc-${order.id}`} className="s-input" value={picked?.id} onChange={e => setRecord(e.target.value)}>
            {records.map(r => <option key={r.id} value={r.id}>{r.label}: {ugx(r.savings)}, {Number(r.shares)} shares</option>)}
          </select>
        </div>
      )}
      <div className="s-order-effect">
        {order.kind === 'withdrawal' && <>
          <Row label="Savings now">{ugx(total('savings'))}</Row>
          <Row label="Can withdraw">{ugx(canWithdraw)}</Row>
          <Row label="Savings after">{ugx(total('savings') - amount)}</Row>
        </>}
        {order.kind !== 'withdrawal' && order.purpose === 'savings' && <>
          <Row label="Savings now">{ugx(picked?.savings)}</Row>
          <Row label="Savings after">{ugx(Number(picked?.savings) + amount)}</Row>
        </>}
        {order.purpose === 'shares' && <>
          {order.kind === 'transfer' && <Row label="Savings">{ugx(picked?.savings)} → {ugx(Number(picked?.savings) - amount)}</Row>}
          <Row label="Shares">{Number(picked?.shares)} → {Number(picked?.shares) + amount / SHARE_PRICE}</Row>
        </>}
        {order.purpose === 'phase' && (account.investment
          ? <Row label="Phase paid">{ugx(account.investment.paid)} → {ugx(Number(account.investment.paid) + amount)} of {ugx(account.investment.target)}</Row>
          : <span className="s-red">This phase record no longer exists.</span>)}
        {order.purpose === 'fee' && <span className="s-muted">Savings and shares stay the same.</span>}
      </div>
      {order.kind === 'withdrawal' && amount > canWithdraw && <div className="s-alert s-alert-error">More than this member can withdraw.</div>}
      {order.kind === 'withdrawal' && <PayoutCheck order={order} account={account} />}
      {order.kind === 'deposit' && order.purpose === 'savings' && (
        <div>
          <label className="s-label" htmlFor={`free-${order.id}`}>How much of it can be withdrawn later? (UGX)</label>
          <input id={`free-${order.id}`} type="number" min="0" max={amount} className="s-input" value={free} onChange={e => setFree(e.target.value)} placeholder="0, all of it is mandatory savings" />
        </div>
      )}
      {(order.kind === 'withdrawal' || (order.kind === 'deposit' && cash)) && (
        <div>
          <label className="s-label" htmlFor={`ref-${order.id}`}>{cash ? 'Receipt number (optional)' : 'Transaction ID of the money you sent'}</label>
          <input id={`ref-${order.id}`} className="s-input" value={ref} onChange={e => setRef(e.target.value)} maxLength={60} required={!cash} />
        </div>
      )}
      {reasonField}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="s-btn s-btn-danger" disabled={busy} onClick={decline}>Decline</button>
        <button className="s-btn s-btn-primary" disabled={busy || !reason.trim()}>
          {busy ? <Loader2 size={16} className="s-spin" /> : <Check size={16} />} {order.kind === 'withdrawal' ? 'Money sent' : 'Confirm'}
        </button>
      </div>
    </form>
  )
}

const Choice = ({ active, onClick, title, sub }) => (
  <button type="button" className={`s-choice ${active ? 'active' : ''}`} aria-pressed={active} onClick={onClick}>
    <span className="s-ink" style={{ fontWeight: 700, fontSize: 14 }}>{title}</span>
    {sub && <span className="s-muted" style={{ fontSize: 12 }}>{sub}</span>}
  </button>
)

// The form behind the Deposit / Withdraw / Buy shares / Savings to shares buttons
export function OrderSheet({ action, investmentId, onClose, onPlaced }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [purpose, setPurpose] = useState(action === 'shares' ? 'shares' : investmentId ? `phase:${investmentId}` : 'savings')
  const [amount, setAmount] = useState('')
  const [shares, setShares] = useState(1)
  const [method, setMethod] = useState(METHODS[0])
  const [record, setRecord] = useState('')
  const [destination, setDestination] = useState('')
  const [note, setNote] = useState('')
  const withdraw = action === 'withdraw', transfer = action === 'transfer'

  useEffect(() => {
    getPortalData().then(d => {
      setData(d)
      setDestination(d.member?.phone || '')
      // Money goes to the newest account unless the member picks another; a transfer starts from the one with most savings
      const list = d.records
      setRecord((transfer ? [...list].sort((a, b) => b.savings - a.savings)[0] : list[list.length - 1])?.id || '')
    }).catch(e => setError(e.message))
    const esc = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [])

  const phases = (data?.investments || []).filter(i => i.investmentPhase !== 'Pioneer' && Number(i.programAmount) > Number(i.investmentAmount))
  const phase = purpose.startsWith('phase:') ? phases.find(p => p.id === purpose.slice(6)) : null
  const byShares = transfer || (!withdraw && purpose === 'shares')
  const total = byShares ? shares * SHARE_PRICE : Number(amount) || 0
  const picked = data?.records.find(r => r.id === record)
  const max = withdraw ? data?.canWithdraw : transfer ? picked?.savings : phase ? phase.programAmount - phase.investmentAmount : null
  const nothing = data && withdraw && !(data.canWithdraw >= 1000)
  const title = withdraw ? 'Withdraw savings' : transfer ? 'Move savings to shares' : action === 'shares' ? 'Buy shares' : 'Make a deposit'

  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    if (total < 1000) return setError('Enter an amount of at least UGX 1,000.')
    if (max != null && total > max) return setError(withdraw ? `You can withdraw up to ${ugx(max)}.` : transfer ? `This account has ${ugx(max)} in savings.` : `Only ${ugx(max)} is left to pay on this phase.`)
    setBusy(true); setError('')
    try {
      await placeOrder({
        kind: withdraw ? 'withdrawal' : transfer ? 'transfer' : 'deposit',
        purpose: phase ? 'phase' : purpose, investmentId: phase?.id, recordId: record,
        amount: String(total), method, destination, note,
      })
      await onPlaced()
    } catch (x) { setError(x.message); setBusy(false) }
  }

  return (
    <div className="s-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <form className="s-sheet-box" onSubmit={submit}>
        <div className="flex items-center gap-2">
          <div className="s-h2" style={{ fontSize: 19, flex: 1 }}>{title}</div>
          <button type="button" className="s-btn s-btn-ghost" style={{ padding: 8 }} onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        {!data && !error && <div className="s-empty"><Loader2 size={20} className="s-spin" /></div>}
        {data && (nothing ? (
          <p className="s-muted" style={{ fontSize: 14, margin: 0 }}>
            {data.savingsBalance > 0
              ? <>Your savings of <b className="s-ink">{ugx(data.savingsBalance)}</b> are mandatory savings or already in an open withdrawal, so there is nothing to withdraw now. Write to the SACCO in this chat if you need help.</>
              : 'You have no savings to withdraw yet.'}
          </p>
        ) : <>
          {withdraw && <div className="s-order-effect"><Row label="You can withdraw">{ugx(data.canWithdraw)}</Row></div>}

          {!withdraw && !transfer && action !== 'shares' && (
            <div>
              <span className="s-label">What is it for?</span>
              <div className="grid grid-cols-2 gap-2">
                <Choice active={purpose === 'savings'} onClick={() => setPurpose('savings')} title="Savings" />
                <Choice active={purpose === 'shares'} onClick={() => setPurpose('shares')} title="Shares" sub={`${ugx(SHARE_PRICE)} each`} />
                {phases.map(p => <Choice key={p.id} active={purpose === `phase:${p.id}`} onClick={() => setPurpose(`phase:${p.id}`)} title={p.investmentPhase} sub={`${ugx(p.programAmount - p.investmentAmount)} left`} />)}
                {data.records.some(r => !r.admin) && <Choice active={purpose === 'fee'} onClick={() => setPurpose('fee')} title="Membership fee" />}
              </div>
            </div>
          )}

          {!withdraw && !phase && data.records.length > 1 && (
            <div>
              <label className="s-label" htmlFor="order-account">{transfer ? 'From which account?' : 'To which account?'}</label>
              <select id="order-account" className="s-input" value={record} onChange={e => setRecord(e.target.value)}>
                {data.records.map(r => <option key={r.id} value={r.id}>{r.label}: {ugx(r.savings)}, {r.shares} shares</option>)}
              </select>
            </div>
          )}

          {byShares ? (
            <div>
              <label className="s-label" htmlFor="order-shares">Number of shares</label>
              <div className="flex items-center gap-2">
                <button type="button" className="s-btn s-btn-ghost" style={{ padding: 12 }} aria-label="One share less" onClick={() => setShares(Math.max(1, shares - 1))}><Minus size={18} /></button>
                <input id="order-shares" type="number" min="1" max="1000" inputMode="numeric" className="s-input" style={{ textAlign: 'center', fontWeight: 700 }} value={shares || ''} onChange={e => setShares(Math.min(1000, Math.max(0, parseInt(e.target.value, 10) || 0)))} />
                <button type="button" className="s-btn s-btn-ghost" style={{ padding: 12 }} aria-label="One share more" onClick={() => setShares(shares + 1)}><Plus size={18} /></button>
              </div>
              <div className="s-muted" style={{ fontSize: 13, marginTop: 6 }}>Costs <b className="s-ink">{ugx(total)}</b>{transfer && picked ? ` from ${ugx(picked.savings)} in savings` : ''}</div>
            </div>
          ) : (
            <div>
              <label className="s-label" htmlFor="order-amount">Amount (UGX)</label>
              <input id="order-amount" type="number" min="1000" step="1" inputMode="numeric" className="s-input" style={{ fontWeight: 700, fontSize: 18 }} value={amount} onChange={e => setAmount(e.target.value)} required />
            </div>
          )}

          {!transfer && (
            <div>
              <span className="s-label">{withdraw ? 'How should we send it?' : 'How will you pay?'}</span>
              <div className="grid grid-cols-2 gap-2">
                {METHODS.map(m => <Choice key={m} active={method === m} onClick={() => setMethod(m)} title={m} sub={m === 'Cash' ? 'At the office' : ''} />)}
              </div>
            </div>
          )}
          {withdraw && method !== 'Cash' && (
            <div>
              <label className="s-label" htmlFor="order-destination">{method === 'Bank' ? 'Bank, account name and number' : 'Phone number and name'}</label>
              <input id="order-destination" className="s-input" value={destination} onChange={e => setDestination(e.target.value)} maxLength={200} required />
            </div>
          )}
          <div>
            <label className="s-label" htmlFor="order-note">{withdraw ? 'Reason' : 'Note (optional)'}</label>
            <input id="order-note" className="s-input" value={note} onChange={e => setNote(e.target.value)} maxLength={300} required={withdraw} minLength={withdraw ? 3 : undefined} />
          </div>
        </>)}
        {error && <div className="s-alert s-alert-error">{error}</div>}
        {data && !nothing && (
          <button className="s-btn s-btn-primary" style={{ padding: 14 }} disabled={busy}>
            {busy ? <Loader2 size={17} className="s-spin" /> : <Check size={17} />} Send order
          </button>
        )}
      </form>
    </div>
  )
}
