const fs = require('fs');
const file = 'c:/Users/israe/Documents/Jbs-Farm/src/pages/Sacco/index.jsx';
let content = fs.readFileSync(file, 'utf8');

// 1. Add Calendar, Check, AlertTriangle, ArrowRight to lucide-react import
if (!content.includes('Calendar,') && !content.includes(', Calendar')) {
  content = content.replace(
    "import { Plus, Search, Filter,",
    "import { Plus, Search, Filter, Calendar, Check, AlertTriangle, ArrowRight,"
  );
}

// 2. Add toggleBankedStatus and bankAirtelTransactions to useSaccoStore destructuring
const saccoDestructOld = `    addTransaction, 
    deleteTransaction,
    getFinancials,`;

const saccoDestructNew = `    addTransaction, 
    deleteTransaction,
    toggleBankedStatus,
    bankAirtelTransactions,
    getFinancials,`;

if (content.includes(saccoDestructOld)) {
  content = content.replace(saccoDestructOld, saccoDestructNew);
}

// 3. Add ledger filter state near searchQuery
const searchStateOld = `  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('')`;

const searchStateNew = `  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('')
  const [ledgerDateFilter, setLedgerDateFilter] = useState('')
  const [ledgerMethodFilter, setLedgerMethodFilter] = useState('All')
  const [ledgerBankedFilter, setLedgerBankedFilter] = useState('All')`;

if (content.includes(searchStateOld) && !content.includes('ledgerDateFilter')) {
  content = content.replace(searchStateOld, searchStateNew);
}

// 4. Replace Tab 5 ACCOUNTS LEDGER section with enhanced Daily Ledger & Verification System
const oldTab5Start = "{/* ─── TAB 5: ACCOUNTS LEDGER ─────────────────────────────────────────── */}";
const oldTab5End = "{/* ─── TAB 6: PETTY CASH ──────────────────────────────────────────────── */}";

const startIdx = content.indexOf(oldTab5Start);
const endIdx = content.indexOf(oldTab5End);

if (startIdx !== -1 && endIdx !== -1) {
  const newTab5Content = `{/* ─── TAB 5: ACCOUNTS LEDGER ─────────────────────────────────────────── */}
      {activeTab === 'accounts' && (
        <div className="space-y-6">
          {/* Top Macro Financial Status */}
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
            <div className="glass-card p-3 border-l-2 border-emerald-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Money in Bank</p>
              <p className="text-sm font-bold text-white mt-1">{formatUGX(financials.moneyInBank)}</p>
            </div>
            <div className="glass-card p-3 border-l-2 border-amber-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Petty Cash</p>
              <p className="text-sm font-bold text-white mt-1">{formatUGX(financials.pettyCash)}</p>
            </div>
            <div className="glass-card p-3 border-l-2 border-purple-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Shares Value</p>
              <p className="text-sm font-bold text-white mt-1">{formatUGX(financials.totalSharesValue)}</p>
            </div>
            <div className="glass-card p-3 border-l-2 border-indigo-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Total Savings</p>
              <p className="text-sm font-bold text-white mt-1">{formatUGX(financials.totalSavings)}</p>
            </div>
            <div className="glass-card p-3 border-l-2 border-red-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Total Used</p>
              <p className="text-sm font-bold text-white mt-1">{formatUGX(financials.totalUsed)}</p>
            </div>
            <div className="glass-card p-3 border-l-2 border-blue-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Net Balance</p>
              <p className="text-sm font-bold text-white mt-1">{formatUGX(financials.netBalance)}</p>
            </div>
          </div>

          {/* Daily Ledger & Module Breakdown Card */}
          {(() => {
            const todayStr = format(new Date(), 'yyyy-MM-dd')
            const activeDate = ledgerDateFilter || todayStr
            const isToday = activeDate === todayStr

            // Day's transactions
            const dayTxs = transactions.filter(t => (t.date || '').startsWith(activeDate))
            const dayIncome = dayTxs.filter(t => t.type === 'Income').reduce((s, t) => s + (Number(t.amount) || 0), 0)
            const dayExpense = dayTxs.filter(t => t.type === 'Expense').reduce((s, t) => s + (Number(t.amount) || 0), 0)
            const dayNet = dayIncome - dayExpense

            // Module breakdown for this specific day
            const mtnTotal = dayTxs.filter(t => t.type === 'Income' && (t.paymentMethod === 'MTN MM' || t.paymentMethod === 'MTN')).reduce((s, t) => s + (Number(t.amount) || 0), 0)
            const airtelTotal = dayTxs.filter(t => t.type === 'Income' && (t.paymentMethod === 'Airtel MM' || t.paymentMethod === 'Airtel')).reduce((s, t) => s + (Number(t.amount) || 0), 0)
            const bankTotal = dayTxs.filter(t => t.type === 'Income' && (t.paymentMethod === 'Bank' || t.source === 'Bank')).reduce((s, t) => s + (Number(t.amount) || 0), 0)
            const cashTotal = dayTxs.filter(t => t.type === 'Income' && (t.paymentMethod === 'Cash' || (!t.paymentMethod && t.source === 'Cash'))).reduce((s, t) => s + (Number(t.amount) || 0), 0)

            // Banked status for day's modules
            const mtnBanked = dayTxs.filter(t => (t.paymentMethod === 'MTN MM' || t.paymentMethod === 'MTN') && t.isBanked).reduce((s, t) => s + (Number(t.amount) || 0), 0)
            const airtelBanked = dayTxs.filter(t => (t.paymentMethod === 'Airtel MM' || t.paymentMethod === 'Airtel') && t.isBanked).reduce((s, t) => s + (Number(t.amount) || 0), 0)
            const cashBanked = dayTxs.filter(t => (t.paymentMethod === 'Cash' || (!t.paymentMethod && t.source === 'Cash')) && t.isBanked).reduce((s, t) => s + (Number(t.amount) || 0), 0)

            // Cumulative pending airtel across all days
            const allPendingAirtel = transactions.filter(t => (t.paymentMethod === 'Airtel MM' || t.paymentMethod === 'Airtel') && !t.isBanked).reduce((s, t) => s + (Number(t.amount) || 0), 0)

            const isMonday = new Date().getDay() === 1

            const handleEmptyAirtelToBank = async () => {
              if (!isMonday) {
                alert('Airtel Money can ONLY be emptied to the bank on Mondays as per SACCO regulations. Today is not Monday.')
                return
              }
              if (allPendingAirtel <= 0) {
                alert('No unbanked Airtel Money funds to transfer.')
                return
              }
              if (confirm(\`Are you sure you want to transfer \${formatUGX(allPendingAirtel)} of Airtel Money to the Bank?\`)) {
                const count = await bankAirtelTransactions()
                alert(\`Successfully verified and transferred \${count} Airtel transactions (\${formatUGX(allPendingAirtel)}) into the bank!\`)
              }
            }

            return (
              <div className="space-y-4">
                {/* Daily Control Bar with Calendar */}
                <div className="glass-card p-4 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 border border-emerald-500/20 bg-emerald-500/5">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400">
                      <Calendar size={20} />
                    </div>
                    <div>
                      <h4 className="text-base font-bold text-white flex items-center gap-2">
                        Daily Accounts Ledger & Net Income
                        {isToday && <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-semibold px-2 py-0.5 rounded-full border border-emerald-500/30">TODAY</span>}
                      </h4>
                      <p className="text-xs text-slate-400">
                        {(() => { try { return format(new Date(activeDate), 'EEEE, dd MMMM yyyy') } catch { return activeDate } })()}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <label className="text-xs font-medium text-slate-300">Select Date:</label>
                    <input
                      type="date"
                      value={activeDate}
                      onChange={(e) => setLedgerDateFilter(e.target.value)}
                      className="input-field text-xs py-1.5 px-3 w-40 bg-slate-900 border-white/20 text-white"
                    />
                    {ledgerDateFilter && (
                      <button
                        onClick={() => setLedgerDateFilter('')}
                        className="btn-secondary text-xs py-1.5 px-2.5 hover:text-white"
                      >
                        Reset to Today
                      </button>
                    )}
                  </div>
                </div>

                {/* Daily Net Income & Payment Module Breakdown */}
                <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                  <div className="glass-card p-3.5 rounded-xl border-l-4 border-emerald-500 bg-emerald-500/10">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Net Income for Day</p>
                    <p className="text-xl font-bold text-white mt-1">{formatUGX(dayNet)}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">In: {formatUGX(dayIncome)} | Out: {formatUGX(dayExpense)}</p>
                  </div>

                  <div className="glass-card p-3 rounded-xl border border-yellow-500/20 bg-yellow-500/5">
                    <div className="flex justify-between items-center">
                      <p className="text-[10px] uppercase tracking-wider text-yellow-400 font-semibold">MTN Mobile Money</p>
                      <span className="text-[9px] text-slate-400">{mtnBanked >= mtnTotal && mtnTotal > 0 ? 'Banked' : 'Cash'}</span>
                    </div>
                    <p className="text-base font-bold text-white mt-1">{formatUGX(mtnTotal)}</p>
                    <div className="text-[10px] text-slate-400 mt-1 flex justify-between">
                      <span>Banked: <strong className="text-emerald-400">{formatUGX(mtnBanked)}</strong></span>
                      <span>Pending: <strong className="text-orange-400">{formatUGX(mtnTotal - mtnBanked)}</strong></span>
                    </div>
                  </div>

                  <div className="glass-card p-3 rounded-xl border border-red-500/20 bg-red-500/5">
                    <div className="flex justify-between items-center">
                      <p className="text-[10px] uppercase tracking-wider text-red-400 font-semibold">Airtel Money</p>
                      <span className="text-[9px] text-slate-400">{airtelBanked >= airtelTotal && airtelTotal > 0 ? 'Banked' : 'Monday only'}</span>
                    </div>
                    <p className="text-base font-bold text-white mt-1">{formatUGX(airtelTotal)}</p>
                    <div className="text-[10px] text-slate-400 mt-1 flex justify-between">
                      <span>Banked: <strong className="text-emerald-400">{formatUGX(airtelBanked)}</strong></span>
                      <span>Pending: <strong className="text-orange-400">{formatUGX(airtelTotal - airtelBanked)}</strong></span>
                    </div>
                  </div>

                  <div className="glass-card p-3 rounded-xl border border-blue-500/20 bg-blue-500/5">
                    <div className="flex justify-between items-center">
                      <p className="text-[10px] uppercase tracking-wider text-blue-400 font-semibold">Direct Bank</p>
                      <span className="text-[9px] text-emerald-400 font-semibold">In Bank</span>
                    </div>
                    <p className="text-base font-bold text-white mt-1">{formatUGX(bankTotal)}</p>
                    <p className="text-[10px] text-slate-400 mt-1">Direct wire / electronic transfer</p>
                  </div>

                  <div className="glass-card p-3 rounded-xl border border-purple-500/20 bg-purple-500/5">
                    <div className="flex justify-between items-center">
                      <p className="text-[10px] uppercase tracking-wider text-purple-400 font-semibold">Cash</p>
                      <span className="text-[9px] text-slate-400">{cashBanked >= cashTotal && cashTotal > 0 ? 'Banked' : 'Petty'}</span>
                    </div>
                    <p className="text-base font-bold text-white mt-1">{formatUGX(cashTotal)}</p>
                    <div className="text-[10px] text-slate-400 mt-1 flex justify-between">
                      <span>Banked: <strong className="text-emerald-400">{formatUGX(cashBanked)}</strong></span>
                      <span>Hand: <strong className="text-purple-300">{formatUGX(cashTotal - cashBanked)}</strong></span>
                    </div>
                  </div>
                </div>

                {/* Airtel Weekly Clearing Rule Banner */}
                <div className="glass-card p-3.5 rounded-xl border border-red-500/30 bg-red-500/5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-red-500/20 text-red-400">
                      <AlertTriangle size={18} />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-white">
                        Airtel Money Banking Rule: <span className="text-red-400">Can only be emptied to bank on Mondays</span>
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Total pending unbanked Airtel funds: <strong className="text-red-400">{formatUGX(allPendingAirtel)}</strong>
                        {isMonday ? ' (Today is Monday: Transfer is AUTHORIZED)' : ' (Disabled today: will unlock on Monday)'}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={handleEmptyAirtelToBank}
                    disabled={!isMonday || allPendingAirtel <= 0}
                    className={\`btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5 shrink-0 \${!isMonday || allPendingAirtel <= 0 ? 'opacity-50 cursor-not-allowed bg-slate-800' : 'bg-red-600 hover:bg-red-700'}\`}
                    title={!isMonday ? 'Airtel Money can only be emptied on Mondays' : 'Transfer all Airtel funds to bank'}
                  >
                    <Check size={14} /> Empty Airtel to Bank
                  </button>
                </div>
              </div>
            )
          })()}

          {/* Ledger Table Controls & Filters */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2">
            <div>
              <h3 className="text-base font-bold text-white">Accounts Transaction Ledger</h3>
              <p className="text-xs text-slate-400">Every member transaction automatically reflects here with verify & banking verification status</p>
            </div>
            <div className="flex gap-2 flex-wrap items-center">
              <select
                value={ledgerMethodFilter}
                onChange={(e) => setLedgerMethodFilter(e.target.value)}
                className="input-field text-xs py-1.5 px-2.5 w-32 bg-slate-900 border-white/20 text-white"
              >
                <option value="All">All Methods</option>
                <option value="MTN MM">MTN MM</option>
                <option value="Airtel MM">Airtel MM</option>
                <option value="Bank">Bank</option>
                <option value="Cash">Cash</option>
              </select>

              <select
                value={ledgerBankedFilter}
                onChange={(e) => setLedgerBankedFilter(e.target.value)}
                className="input-field text-xs py-1.5 px-2.5 w-32 bg-slate-900 border-white/20 text-white"
              >
                <option value="All">All Status</option>
                <option value="Banked">Banked Only</option>
                <option value="Unbanked">Not Banked</option>
              </select>

              <button onClick={() => expenseExcelInputRef.current?.click()} className="btn-secondary text-indigo-400 py-1.5 px-3 text-xs flex items-center gap-1.5">
                <Upload size={13} /> Import Expenses
              </button>
              <button onClick={() => { setTxForm(initialTxForm); setIsTxModalOpen(true) }} className="btn-primary py-1.5 px-3 text-xs flex items-center gap-1.5">
                <Plus size={13} /> Add Transaction
              </button>
            </div>
          </div>

          {/* Transaction Ledger Table with Banking Toggle Verification */}
          {(() => {
            let filteredTx = transactions.map(t => ({
              ...t,
              memberName: members.find(m => m.id === t.memberId)?.name || t.description || '—'
            }))

            if (ledgerDateFilter) {
              filteredTx = filteredTx.filter(t => (t.date || '').startsWith(ledgerDateFilter))
            }
            if (ledgerMethodFilter !== 'All') {
              filteredTx = filteredTx.filter(t => (t.paymentMethod || 'Cash') === ledgerMethodFilter || (ledgerMethodFilter === 'MTN MM' && t.paymentMethod === 'MTN') || (ledgerMethodFilter === 'Airtel MM' && t.paymentMethod === 'Airtel'))
            }
            if (ledgerBankedFilter === 'Banked') {
              filteredTx = filteredTx.filter(t => t.isBanked)
            } else if (ledgerBankedFilter === 'Unbanked') {
              filteredTx = filteredTx.filter(t => !t.isBanked)
            }

            filteredTx.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))

            return (
              <DataTable
                columns={[
                  { key: 'date', label: 'Date', render: (val) => {
                    try { return format(new Date(val), 'dd MMM yyyy') } catch { return val }
                  }},
                  { key: 'memberName', label: 'Member / Payer', render: (v, row) => (
                    <div>
                      <span className="font-semibold text-white block">{v}</span>
                      <span className="text-[10px] text-slate-400 line-clamp-1">{row.description}</span>
                    </div>
                  )},
                  { key: 'category', label: 'Category', render: (v) => <span className="text-xs text-slate-300">{v}</span> },
                  { key: 'paymentMethod', label: 'Module / Method', render: (v) => {
                    const m = v || 'Cash'
                    let badge = 'text-purple-300 bg-purple-500/10 border-purple-500/20'
                    if (m.includes('MTN')) badge = 'text-yellow-300 bg-yellow-500/10 border-yellow-500/20'
                    if (m.includes('Airtel')) badge = 'text-red-300 bg-red-500/10 border-red-500/20'
                    if (m === 'Bank') badge = 'text-blue-300 bg-blue-500/10 border-blue-500/20'
                    return (
                      <span className={\`text-xs font-mono px-2 py-0.5 rounded-full border \${badge}\`}>
                        {m}
                      </span>
                    )
                  }},
                  { key: 'isBanked', label: 'Banking Verification', render: (val, row) => (
                    <button
                      onClick={async () => {
                        const isAirtel = (row.paymentMethod === 'Airtel MM' || row.paymentMethod === 'Airtel')
                        const isMonday = new Date().getDay() === 1
                        if (isAirtel && !val && !isMonday) {
                          alert('Airtel Money can ONLY be verified into the bank on Mondays as per SACCO rules.')
                          return
                        }
                        await toggleBankedStatus(row.id)
                      }}
                      className={\`text-xs font-semibold px-2.5 py-1 rounded-lg border flex items-center gap-1.5 transition-all \${
                        val 
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/30' 
                          : 'bg-orange-500/20 text-orange-300 border-orange-500/40 hover:bg-orange-500/30'
                      }\`}
                      title="Click to toggle Banked / Unbanked verification"
                    >
                      <Check size={12} className={val ? 'text-emerald-400' : 'opacity-40'} />
                      {val ? 'Banked (Verified)' : 'Mark Banked'}
                    </button>
                  )},
                  { key: 'amount', label: 'Amount', render: (v, row) => (
                    <span className={\`font-bold \${row.type === 'Expense' ? 'text-red-400' : 'text-emerald-400'}\`}>
                      {row.type === 'Expense' ? '-' : '+'}{formatUGX(v)}
                    </span>
                  )},
                  { key: 'actions', label: '', sortable: false, render: (_, row) => (
                    <button onClick={() => deleteTransaction(row.id)} className="p-1 text-slate-500 hover:text-red-400" title="Delete">
                      <Trash2 size={13} />
                    </button>
                  )}
                ]}
                data={filteredTx}
                pageSize={20}
              />
            )
          })()}
        </div>
      )}\n\n      `;

  content = content.substring(0, startIdx) + newTab5Content + content.substring(endIdx);
  fs.writeFileSync(file, content, 'utf8');
  console.log('Sacco/index.jsx Tab 5 updated with complete Daily Ledger, Module Breakdown & Airtel Rule!');
} else {
  console.log('Could not find Tab 5 boundaries in Sacco/index.jsx');
}

