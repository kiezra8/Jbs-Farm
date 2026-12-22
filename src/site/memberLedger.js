// A member's own statement: money in (credit), money out (debit) and the balance after each entry.
const PHASE_CATEGORIES = ['Investment Club', 'Phase 4 Goat Project', 'Investment Adjustment']
export const isPhaseMoney = (t) => PHASE_CATEGORIES.includes(t.category)
const day = (d) => String(d || '').slice(0, 10)

export function buildMemberLedger(transactions, scope = 'all') {
  const rows = transactions
    .filter(t => t.date && (scope === 'all' || (scope === 'phase') === isPhaseMoney(t)))
    .map(t => {
      const amount = Number(t.amount) || 0
      // A 'Transfer' only moves money between the member's own savings and shares
      return { id: t.id, tx: t, date: day(t.date), credit: t.type === 'Income' ? amount : 0, debit: t.type === 'Expense' ? amount : 0 }
    })
  const opening = (e) => (e.tx.category === 'Opening Balance' ? 0 : 1)
  rows.sort((a, b) =>
    a.date.localeCompare(b.date) || opening(a) - opening(b) ||
    String(a.tx.createdAt || '').localeCompare(String(b.tx.createdAt || '')) || a.id.localeCompare(b.id))
  let balance = 0
  return rows.map(e => ({ ...e, balance: (balance += e.credit - e.debit) }))
}

// The twelve months of a yearly record, in the order of that financial year.
// Year 1 runs January to December 2026, Year 2 from February 2026, Year 3 from July 2026.
const SHEET_START = { 'Financial Year 1|2026': [2026, 0], 'Financial Year 2|2026-2027': [2026, 1], 'Financial Year 3|2027': [2026, 6] }
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
export function sheetMonths(row, label) {
  const [year, first] = SHEET_START[`${label}|${row.year}`] || [parseInt(row.year, 10) || new Date().getFullYear(), 0]
  return MONTHS.map((_, i) => {
    const d = new Date(year, first + i, 1)
    return {
      date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`,
      label: d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' }),
      amount: Number(row[MONTHS[d.getMonth()]]) || 0,
    }
  })
}

// What the member pays in a month, averaged over the last six full months
export function monthlyPace(transactions, today = new Date()) {
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth() - 1 - i, 1)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  })
  const total = transactions
    .filter(t => t.type === 'Income' && t.category !== 'Opening Balance' && t.paymentMethod !== 'Internal Transfer' &&
      !isPhaseMoney(t) && months.includes(day(t.date).slice(0, 7)))
    .reduce((s, t) => s + (Number(t.amount) || 0), 0)
  return total / 6
}

// Savings fill the plans one after another (earliest date first), so no shilling is counted twice
export function sharePlans(goals, savings) {
  const order = [...goals].sort((a, b) =>
    String(a.targetDate || '9999').localeCompare(String(b.targetDate || '9999')) ||
    String(a.createdAt).localeCompare(String(b.createdAt)))
  let left = Math.max(0, Number(savings) || 0)
  return order.map(g => {
    const target = Number(g.targetAmount) || 0
    const saved = Math.min(left, target)
    left -= saved
    return { ...g, target, saved, remaining: target - saved }
  })
}
