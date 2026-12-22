import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { Download, ChevronLeft, ChevronRight } from 'lucide-react'
import { formatUGXShort as ugx } from './imageUtils'
import { buildMemberLedger } from './memberLedger'
import { periodRange, periodLabel, periodRows, shiftDate, summarise } from '../utils/bankLedger'
import { generatePeriodStatementPDF } from '../utils/memberPeriodStatementPdf'

const KINDS = [['day', 'Day'], ['week', 'Week'], ['month', 'Month']]
const SCOPES = [['all', 'All my money'], ['savings', 'Savings & shares'], ['phase', 'Phase money']]
const shortDate = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const right = { textAlign: 'right', whiteSpace: 'nowrap' }

function Entries({ entries }) {
  return (
    <table className="s-table">
      <thead><tr><th>Details</th><th style={{ textAlign: 'right' }}>Amount / balance</th></tr></thead>
      <tbody>
        {[...entries].reverse().map(e => (
          <tr key={e.id}>
            <td>
              <span style={{ fontWeight: 600 }}>{shortDate(e.date)}</span> · {e.tx.category}
              <span className="s-muted" style={{ display: 'block', fontSize: 12, overflowWrap: 'anywhere' }}>{[e.tx.paymentMethod, e.tx.description].filter(Boolean).join(' · ')}</span>
            </td>
            <td style={right}>
              <span style={{ fontWeight: 600, display: 'block' }} className={e.debit ? 's-red' : e.credit ? 's-green' : 's-muted'}>
                {e.debit ? `−${ugx(e.debit)}` : e.credit ? `+${ugx(e.credit)}` : `${ugx(e.tx.amount)} moved`}
              </span>
              <span className="s-muted" style={{ fontSize: 12 }}>{ugx(e.balance)}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export default function MemberStatement({ data, memberNumber, initialDate }) {
  const [kind, setKind] = useState('month')
  const [scope, setScope] = useState('all')
  const [date, setDate] = useState(() => initialDate || format(new Date(), 'yyyy-MM-dd'))
  const [showAll, setShowAll] = useState(false)

  const ledger = useMemo(() => buildMemberLedger(data.transactions, scope), [data.transactions, scope])
  const [from, to] = periodRange(kind, date)
  const period = useMemo(() => summarise(ledger, from, to), [ledger, from, to])
  const rows = useMemo(() => periodRows(ledger, kind), [ledger, kind])
  const label = periodLabel(kind, from, to)
  const kindLabel = KINDS.find(k => k[0] === kind)[1]

  const download = (whole) => generatePeriodStatementPDF({
    data, memberNumber,
    scopeLabel: SCOPES.find(s => s[0] === scope)[1],
    label: whole ? 'Full statement' : `${kindLabel} statement · ${label}`,
    period: whole ? summarise(ledger, '0000-01-01', '9999-12-31') : period,
  })

  return (
    <div className="grid gap-3">
      <div className="s-tabs" role="group" aria-label="Statement period">
        {KINDS.map(([k, l]) => (
          <button key={k} className={`s-tab ${kind === k ? 'active' : ''}`} style={{ flex: 1 }} aria-pressed={kind === k} onClick={() => { setKind(k); setShowAll(false) }}>{l}</button>
        ))}
      </div>
      <select className="s-input" aria-label="Which money to show" value={scope} onChange={e => setScope(e.target.value)}>
        {SCOPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>

      <div className="s-card" style={{ padding: 14 }}>
        <div className="flex items-center gap-2">
          <button className="s-btn s-btn-ghost" style={{ padding: 9 }} aria-label={`Previous ${kind}`} onClick={() => setDate(shiftDate(date, kind, -1))}><ChevronLeft size={18} /></button>
          <div className="s-ink" style={{ flex: 1, textAlign: 'center', fontWeight: 700 }}>{label}</div>
          <button className="s-btn s-btn-ghost" style={{ padding: 9 }} aria-label={`Next ${kind}`} onClick={() => setDate(shiftDate(date, kind, 1))}><ChevronRight size={18} /></button>
        </div>
        <input type="date" className="s-input" style={{ marginTop: 10 }} aria-label="Choose a date" value={date} onChange={e => e.target.value && setDate(e.target.value)} />
        <div className="grid grid-cols-2 gap-3" style={{ marginTop: 12 }}>
          <div><div className="s-stat-label">Balance at start</div><div className="s-ink" style={{ fontWeight: 700 }}>{ugx(period.opening)}</div></div>
          <div><div className="s-stat-label">Balance at end</div><div className="s-ink" style={{ fontWeight: 700 }}>{ugx(period.closing)}</div></div>
          <div><div className="s-stat-label">Paid in</div><div className="s-green" style={{ fontWeight: 700 }}>{ugx(period.credit)}</div></div>
          <div><div className="s-stat-label">Taken out</div><div className="s-red" style={{ fontWeight: 700 }}>{ugx(period.debit)}</div></div>
        </div>
        {scope !== 'phase' && <p className="s-muted" style={{ fontSize: 12.5, marginTop: 10 }}>The balance counts everything you have paid in, including your membership fee.</p>}
      </div>

      <div className="s-card" style={{ overflowX: 'auto' }}>
        {period.entries.length === 0 ? <div className="s-empty">No payments in this {kind}.</div> : <Entries entries={period.entries} />}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button className="s-btn s-btn-primary" onClick={() => download(false)}><Download size={17} /> This {kind}</button>
        <button className="s-btn s-btn-ghost" onClick={() => download(true)}><Download size={17} /> Full statement</button>
      </div>

      {rows.length > 0 && (
        <div className="s-card" style={{ overflowX: 'auto' }}>
          <div className="s-ink" style={{ fontWeight: 700, padding: '12px 14px' }}>Every {kind} with payments</div>
          <table className="s-table">
            <thead><tr><th>{kindLabel}</th><th style={{ textAlign: 'right' }}>In / out</th><th style={{ textAlign: 'right' }}>Balance</th></tr></thead>
            <tbody>
              {(showAll ? rows : rows.slice(0, 12)).map(r => (
                <tr key={r.id}>
                  <td>
                    <button className="s-link" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', textAlign: 'left' }}
                      onClick={() => { setDate(r.from); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>{periodLabel(kind, r.from, r.to)}</button>
                  </td>
                  <td style={right}>
                    {r.credit > 0 && <span className="s-green" style={{ display: 'block' }}>+{r.credit.toLocaleString('en-US')}</span>}
                    {r.debit > 0 && <span className="s-red" style={{ display: 'block' }}>−{r.debit.toLocaleString('en-US')}</span>}
                  </td>
                  <td style={right}>{r.closing.toLocaleString('en-US')}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!showAll && rows.length > 12 && <button className="s-btn s-btn-ghost" style={{ width: '100%' }} onClick={() => setShowAll(true)}>Show all {rows.length}</button>}
        </div>
      )}
    </div>
  )
}
