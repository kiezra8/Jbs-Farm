import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, FileSpreadsheet, FileText, Landmark } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import DataTable from '../../components/ui/DataTable'
import { formatUGX } from '../../utils/formatters'
import { exportToExcel, exportToPDF } from '../../utils/exporters'
import { BANK_OPENING, buildBankLedger, periodLabel, periodRange, periodRows, shiftDate, summarise } from '../../utils/bankLedger'

// The ledger keeps the category "Admin Fee"; people see it as the membership fee
const showCategory = (c) => (c === 'Admin Fee' ? 'Membership Fee' : c)

const KINDS = [['day', 'Day'], ['week', 'Week'], ['month', 'Month']]
const METHODS = ['Bank', 'MTN MM', 'Airtel MM', 'Cash']
const money = (v) => (v ? formatUGX(v) : '—')
const shortDate = (v) => format(parseISO(String(v).slice(0, 10)), 'dd MMM yyyy')

export default function BankLedger({ transactions, members, addTransaction, updateTransaction }) {
  const today = format(new Date(), 'yyyy-MM-dd')
  const [date, setDate] = useState(today)
  const [kind, setKind] = useState('day')
  const [showOpening, setShowOpening] = useState(false)
  const [showUnstated, setShowUnstated] = useState(false)
  const [saving, setSaving] = useState(false)
  const [opening, setOpening] = useState({ date: '2026-01-31', amount: '' })

  const ledger = useMemo(() => buildBankLedger(transactions), [transactions])
  const summaries = useMemo(() => KINDS.map(([k, label]) => ({ k, label, ...summarise(ledger, ...periodRange(k, date)) })), [ledger, date])
  const history = useMemo(() => periodRows(ledger, kind), [ledger, kind])
  const names = useMemo(() => new Map(members.map(m => [m.id, m.name])), [members])
  const unstated = useMemo(() => transactions
    .filter(t => t.paymentMethod === 'Not stated')
    .sort((a, b) => String(b.date).localeCompare(String(a.date))), [transactions])
  const active = summaries.find(s => s.k === kind)
  const openingTx = transactions.find(t => t.category === BANK_OPENING)

  const who = (t) => names.get(t.memberId) || t.description || t.category

  const toggleOpening = () => {
    if (openingTx) setOpening({ date: String(openingTx.date).slice(0, 10), amount: openingTx.amount })
    setShowOpening(v => !v)
  }
  const saveOpening = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const data = { date: opening.date, amount: Number(opening.amount) || 0 }
      if (openingTx) await updateTransaction(openingTx.id, data)
      else {
        await addTransaction({
          ...data, type: 'Income', source: 'Bank', category: BANK_OPENING,
          paymentMethod: 'Bank', isBanked: true, description: 'Balance on the bank statement',
        })
      }
      setShowOpening(false)
    } finally {
      setSaving(false)
    }
  }

  const exportArgs = {
    title: `SACCO Bank Statement - ${periodLabel(kind, active.from, active.to)}`,
    filename: `SACCO_Bank_${kind}_${active.from}`,
    columns: [
      { key: 'date', header: 'Date' }, { key: 'who', header: 'Details' }, { key: 'category', header: 'Category' },
      { key: 'debit', header: 'Debit (out)' }, { key: 'credit', header: 'Credit (in)' }, { key: 'balance', header: 'Balance' },
    ],
    rows: [
      { date: active.from, who: 'Opening balance', balance: active.opening },
      ...active.entries.map(e => ({
        date: e.date, who: who(e.tx), category: e.tx.category, debit: e.debit || '', credit: e.credit || '', balance: e.balance,
      })),
      { date: active.to, who: 'Closing balance', debit: active.debit, credit: active.credit, balance: active.closing },
    ],
  }

  return (
    <div className="glass-card p-4 rounded-2xl space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-500/20 text-blue-400"><Landmark size={20} /></div>
          <div>
            <h3 className="text-base font-bold text-white">Bank Debit &amp; Credit</h3>
            <p className="text-xs text-slate-400">Credit is money into the bank, debit is money out</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button type="button" aria-label={`Previous ${kind}`} onClick={() => setDate(shiftDate(date, kind, -1))} className="btn-secondary p-2"><ChevronLeft size={14} /></button>
          <input type="date" aria-label="Date" value={date} onChange={e => e.target.value && setDate(e.target.value)} className="input-field text-xs py-1.5 px-3 w-40" />
          <button type="button" aria-label={`Next ${kind}`} onClick={() => setDate(shiftDate(date, kind, 1))} className="btn-secondary p-2"><ChevronRight size={14} /></button>
          {date !== today && <button type="button" onClick={() => setDate(today)} className="btn-secondary text-xs py-1.5 px-2.5">Today</button>}
          <button type="button" onClick={toggleOpening} className="btn-secondary text-xs py-1.5 px-2.5">{openingTx ? 'Edit opening balance' : 'Set opening balance'}</button>
        </div>
      </div>

      {showOpening && (
        <form onSubmit={saveOpening} className="flex flex-col sm:flex-row sm:items-end gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
          <label className="text-xs text-slate-300">Date on the bank statement
            <input required type="date" value={opening.date} onChange={e => setOpening({ ...opening, date: e.target.value })} className="input-field text-xs py-1.5 px-3 block mt-1" />
          </label>
          <label className="text-xs text-slate-300">Balance that day (UGX)
            <input required type="number" min="0" value={opening.amount} onChange={e => setOpening({ ...opening, amount: e.target.value })} className="input-field text-xs py-1.5 px-3 block mt-1" />
          </label>
          <button type="submit" disabled={saving} className="btn-primary text-xs py-2 px-3">{saving ? 'Saving…' : 'Save'}</button>
        </form>
      )}
      {!openingTx && ledger.length > 0 && (
        <p className="text-xs font-medium text-amber-700">
          Balances start from zero on {shortDate(ledger[0].date)}. Set the opening balance from your bank statement to match the real account.
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {summaries.map(s => (
          <button
            type="button" key={s.k} onClick={() => setKind(s.k)} aria-pressed={kind === s.k}
            className={`text-left p-4 rounded-xl border bg-white/5 ${kind === s.k ? 'border-blue-500 ring-1 ring-blue-500' : 'border-white/10'}`}
          >
            <p className="text-xs font-bold text-white">End of {s.label}</p>
            <p className="text-[11px] text-slate-400 mb-2">{periodLabel(s.k, s.from, s.to)}</p>
            <dl className="text-xs space-y-1">
              <div className="flex justify-between"><dt className="text-slate-400">Opening</dt><dd className="text-slate-300">{formatUGX(s.opening)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-400">Credit (in)</dt><dd className="text-emerald-400 font-semibold">{formatUGX(s.credit)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-400">Debit (out)</dt><dd className="text-red-400 font-semibold">{formatUGX(s.debit)}</dd></div>
              <div className="flex justify-between border-t border-white/10 pt-1.5 mt-1.5"><dt className="text-white font-semibold">Closing</dt><dd className="text-white font-bold text-sm">{formatUGX(s.closing)}</dd></div>
            </dl>
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h4 className="text-sm font-bold text-white">Entries: {periodLabel(kind, active.from, active.to)}</h4>
        <div className="flex gap-2">
          <button type="button" onClick={() => exportToExcel(exportArgs)} className="btn-secondary text-emerald-400 text-xs py-1.5 px-3 flex items-center gap-1.5"><FileSpreadsheet size={13} /> Excel</button>
          <button type="button" onClick={() => exportToPDF(exportArgs)} className="btn-secondary text-red-400 text-xs py-1.5 px-3 flex items-center gap-1.5"><FileText size={13} /> PDF</button>
        </div>
      </div>
      <DataTable
        key={`entries-${kind}-${active.from}`} pageSize={15} data={active.entries} emptyMessage={`No bank entries for this ${kind}`}
        columns={[
          { key: 'date', label: 'Date', render: v => shortDate(v) },
          { key: 'tx', label: 'Details', sortable: false, render: t => (
            <div>
              <span className="font-semibold text-white block">{who(t)}</span>
              <span className="text-[10px] text-slate-400">{showCategory(t.category)}{names.has(t.memberId) && t.description ? ` · ${t.description}` : ''}</span>
            </div>
          ) },
          { key: 'debit', label: 'Debit', render: v => <span className="text-red-400 font-semibold">{money(v)}</span> },
          { key: 'credit', label: 'Credit', render: v => <span className="text-emerald-400 font-semibold">{money(v)}</span> },
          { key: 'balance', label: 'Balance', render: v => <span className="font-bold text-white">{formatUGX(v)}</span> },
        ]}
      />

      <h4 className="text-sm font-bold text-white">Closing balance by {kind}</h4>
      <DataTable
        key={`history-${kind}`} pageSize={10} data={history} emptyMessage="No bank entries yet" onRowClick={r => setDate(r.from)}
        columns={[
          { key: 'from', label: KINDS.find(([k]) => k === kind)[1], render: (v, r) => <span className="font-semibold text-white">{periodLabel(kind, v, r.to)}</span> },
          { key: 'opening', label: 'Opening', render: v => formatUGX(v) },
          { key: 'debit', label: 'Debit', render: v => <span className="text-red-400">{money(v)}</span> },
          { key: 'credit', label: 'Credit', render: v => <span className="text-emerald-400">{money(v)}</span> },
          { key: 'closing', label: 'Closing', render: v => <span className="font-bold text-white">{formatUGX(v)}</span> },
        ]}
      />

      {unstated.length > 0 && (
        <div className="space-y-2">
          <button type="button" onClick={() => setShowUnstated(v => !v)} className="btn-secondary text-amber-400 text-xs py-1.5 px-3">
            {showUnstated ? 'Hide' : 'Review'} {unstated.length} entries with no payment method
          </button>
          {showUnstated && (
            <>
              <p className="text-xs text-slate-400">These are not in the bank figures. Choose how each was paid; anything set to Bank is added above.</p>
              <DataTable
                pageSize={10} data={unstated}
                columns={[
                  { key: 'date', label: 'Date', render: v => shortDate(v) },
                  { key: 'description', label: 'Details', render: (v, t) => (
                    <div>
                      <span className="font-semibold text-white block">{who(t)}</span>
                      <span className="text-[10px] text-slate-400">{showCategory(t.category)} · {v}</span>
                    </div>
                  ) },
                  { key: 'amount', label: 'Amount', render: (v, t) => (
                    <span className={`font-semibold ${t.type === 'Expense' ? 'text-red-400' : 'text-emerald-400'}`}>{t.type === 'Expense' ? '-' : '+'}{formatUGX(v)}</span>
                  ) },
                  { key: 'paymentMethod', label: 'Paid by', sortable: false, render: (_, t) => (
                    <select
                      aria-label="Paid by" value="" className="input-field text-xs py-1 px-2 w-32"
                      onChange={e => updateTransaction(t.id, { paymentMethod: e.target.value, isBanked: e.target.value === 'Bank' })}
                    >
                      <option value="" disabled>Choose…</option>
                      {METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                  ) },
                ]}
              />
            </>
          )}
        </div>
      )}
    </div>
  )
}
