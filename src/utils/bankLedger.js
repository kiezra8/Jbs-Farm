// Bank book for the SACCO, built from saccoTransactions.
// Credit = money into the bank, debit = money out of the bank (as on a bank statement).
import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth, addDays, parseISO } from 'date-fns'

export const BANK_OPENING = 'Bank Opening Balance'
const day = (d) => String(d || '').slice(0, 10)
const iso = (d) => format(d, 'yyyy-MM-dd')

// Book entries that never moved cash: balances brought forward and savings moved to shares or investments
export const isNonCash = (t) =>
  t.category === 'Opening Balance' || t.paymentMethod === 'Internal Transfer' ||
  (t.type === 'Transfer' && t.category === 'Share Purchase')

export function toBankEntry(t) {
  if (isNonCash(t)) return null
  const amount = Number(t.amount) || 0
  const direct = t.paymentMethod === 'Bank' || t.source === 'Bank'
  const base = { id: t.id, tx: t, credit: 0, debit: 0, date: day(t.date) }
  if (t.type === 'Transfer') return direct ? { ...base, debit: amount } : { ...base, credit: amount }
  if (t.type === 'Expense') return direct ? { ...base, debit: amount } : null
  if (direct) return { ...base, credit: amount }
  // Mobile money or cash reaches the bank on the day it is marked as banked
  return t.isBanked ? { ...base, credit: amount, date: day(t.bankedOn || t.date) } : null
}

export function buildBankLedger(transactions) {
  const rows = transactions.map(toBankEntry).filter(e => e && e.date)
  const first = (e) => (e.tx.category === BANK_OPENING ? 0 : 1)
  rows.sort((a, b) =>
    a.date.localeCompare(b.date) || first(a) - first(b) ||
    String(a.tx.createdAt || '').localeCompare(String(b.tx.createdAt || '')) || a.id.localeCompare(b.id))
  let balance = 0
  return rows.map(e => ({ ...e, balance: (balance += e.credit - e.debit) }))
}

export function periodRange(kind, dateStr) {
  const d = parseISO(dateStr)
  if (kind === 'week') return [iso(startOfWeek(d, { weekStartsOn: 1 })), iso(endOfWeek(d, { weekStartsOn: 1 }))]
  if (kind === 'month') return [iso(startOfMonth(d)), iso(endOfMonth(d))]
  return [dateStr, dateStr]
}

export function summarise(ledger, from, to) {
  let opening = 0, credit = 0, debit = 0
  const entries = []
  for (const e of ledger) {
    if (e.date < from) opening += e.credit - e.debit
    else if (e.date <= to) { credit += e.credit; debit += e.debit; entries.push(e) }
  }
  return { from, to, opening, credit, debit, closing: opening + credit - debit, entries }
}

// One row per day, week or month that had bank activity, newest first
export function periodRows(ledger, kind) {
  const map = new Map()
  let balance = 0
  for (const e of ledger) {
    const [from, to] = periodRange(kind, e.date)
    if (!map.has(from)) map.set(from, { id: from, from, to, opening: balance, credit: 0, debit: 0 })
    const r = map.get(from)
    r.credit += e.credit
    r.debit += e.debit
    balance += e.credit - e.debit
    r.closing = balance
  }
  return [...map.values()].reverse()
}

export const periodLabel = (kind, from, to) => {
  const f = parseISO(from)
  if (kind === 'month') return format(f, 'MMMM yyyy')
  if (kind === 'week') return `${format(f, 'dd MMM')} – ${format(parseISO(to), 'dd MMM yyyy')}`
  return format(f, 'EEE, dd MMM yyyy')
}

export const shiftDate = (dateStr, kind, step) => {
  const d = parseISO(dateStr)
  if (kind === 'month') return iso(new Date(d.getFullYear(), d.getMonth() + step, 1))
  return iso(addDays(d, step * (kind === 'week' ? 7 : 1)))
}
