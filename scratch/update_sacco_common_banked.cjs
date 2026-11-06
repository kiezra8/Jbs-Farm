const fs = require('fs');
const file = 'c:/Users/israe/Documents/Jbs-Farm/src/pages/Sacco/index.jsx';
let content = fs.readFileSync(file, 'utf8');

// Target the Top Macro Financial Status in Tab 5: ACCOUNTS LEDGER
const targetGrid = `<div className="grid grid-cols-2 md:grid-cols-6 gap-3">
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
          </div>`;

const replacementGrid = `{/* Cumulative Common Banking Status (All Collections Banked vs Not Banked) */}
          {(() => {
            const allIncomeTxs = transactions.filter(t => t.type === 'Income')
            const cumulativeTotal = allIncomeTxs.reduce((s, t) => s + (Number(t.amount) || 0), 0)
            const cumulativeBanked = allIncomeTxs.filter(t => t.isBanked).reduce((s, t) => s + (Number(t.amount) || 0), 0)
            const cumulativeUnbanked = cumulativeTotal - cumulativeBanked
            const bankedPct = cumulativeTotal > 0 ? Math.round((cumulativeBanked / cumulativeTotal) * 100) : 0

            return (
              <div className="glass-card p-4 rounded-2xl border border-white/10 bg-slate-900/60 shadow-lg">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 mb-3 border-b border-white/10 gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider">Common Collections &amp; Banking Summary</h3>
                    <p className="text-xs text-slate-400">Total verified funds sent to the bank versus funds pending / not banked</p>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 self-start sm:self-auto">
                    {bankedPct}% Banked
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
                  <div className="p-3 rounded-xl bg-white/5 border border-white/5">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Total Collections</p>
                    <p className="text-lg font-bold text-white mt-1">{formatUGX(cumulativeTotal)}</p>
                    <p className="text-[10px] text-slate-500 mt-0.5">{allIncomeTxs.length} total transaction(s)</p>
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                    <p className="text-[10px] uppercase tracking-wider text-emerald-400 font-semibold">Total Banked</p>
                    <p className="text-lg font-bold text-emerald-400 mt-1">{formatUGX(cumulativeBanked)}</p>
                    <p className="text-[10px] text-emerald-400/70 mt-0.5">Verified &amp; secured in bank</p>
                  </div>
                  <div className="p-3 rounded-xl bg-orange-500/10 border border-orange-500/20">
                    <p className="text-[10px] uppercase tracking-wider text-orange-400 font-semibold">What Wasn't Banked (Pending)</p>
                    <p className="text-lg font-bold text-orange-400 mt-1">{formatUGX(cumulativeUnbanked)}</p>
                    <p className="text-[10px] text-orange-400/70 mt-0.5">Cash in hand / mobile money</p>
                  </div>
                </div>
              </div>
            )
          })()}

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
          </div>`;

if (content.includes(targetGrid)) {
  content = content.replace(targetGrid, replacementGrid);
  fs.writeFileSync(file, content, 'utf8');
  console.log('Added common summary showing Total Banked and What Wasnt Banked!');
} else {
  console.log('Target grid not found');
}

