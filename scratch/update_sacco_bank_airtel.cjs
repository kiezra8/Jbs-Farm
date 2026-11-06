const fs = require('fs');
const file = 'c:/Users/israe/Documents/Jbs-Farm/src/pages/Sacco/index.jsx';
let content = fs.readFileSync(file, 'utf8');

// 1. In Sacco/index.jsx, compute bankBanked and bankPending
const targetBankCompute = `const bankTotal = dayTxs.filter(t => t.type === 'Income' && (t.paymentMethod === 'Bank' || t.source === 'Bank')).reduce((s, t) => s + (Number(t.amount) || 0), 0)`;
const replacementBankCompute = `const bankTotal = dayTxs.filter(t => t.type === 'Income' && (t.paymentMethod === 'Bank' || t.source === 'Bank')).reduce((s, t) => s + (Number(t.amount) || 0), 0)
            const bankBanked = dayTxs.filter(t => (t.paymentMethod === 'Bank' || t.source === 'Bank') && t.isBanked).reduce((s, t) => s + (Number(t.amount) || 0), 0)
            const bankPending = bankTotal - bankBanked`;

if (content.includes(targetBankCompute)) {
  content = content.replace(targetBankCompute, replacementBankCompute);
}

// 2. Update Direct Bank Card UI to show banked vs pending
const targetBankCard = `<div className="glass-card p-3 rounded-xl border border-blue-500/20 bg-blue-500/5">
                    <div className="flex justify-between items-center">
                      <p className="text-[10px] uppercase tracking-wider text-blue-400 font-semibold">Direct Bank</p>
                      <span className="text-[9px] text-emerald-400 font-semibold">In Bank</span>
                    </div>
                    <p className="text-base font-bold text-white mt-1">{formatUGX(bankTotal)}</p>
                    <p className="text-[10px] text-slate-400 mt-1">Direct wire / electronic transfer</p>
                  </div>`;

const replacementBankCard = `<div className="glass-card p-3 rounded-xl border border-blue-500/20 bg-blue-500/5">
                    <div className="flex justify-between items-center">
                      <p className="text-[10px] uppercase tracking-wider text-blue-400 font-semibold">Direct Bank</p>
                      <span className="text-[9px] text-slate-400">{bankBanked >= bankTotal && bankTotal > 0 ? 'Verified' : 'Wire'}</span>
                    </div>
                    <p className="text-base font-bold text-white mt-1">{formatUGX(bankTotal)}</p>
                    <div className="text-[10px] text-slate-400 mt-1 flex justify-between">
                      <span>Banked: <strong className="text-emerald-400">{formatUGX(bankBanked)}</strong></span>
                      <span>Pending: <strong className="text-orange-400">{formatUGX(bankPending)}</strong></span>
                    </div>
                  </div>`;

if (content.includes(targetBankCard)) {
  content = content.replace(targetBankCard, replacementBankCard);
}

// 3. Remove the persistent warning banner for Airtel on the UI, only showing it if there is unbanked money
const targetAirtelBanner = `{/* Airtel Weekly Clearing Rule Banner */}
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
                </div>`;

const replacementAirtelBanner = `{/* Airtel Weekly Clearing Banner - Only rendered when there is unbanked Airtel money */}
                {allPendingAirtel > 0 && (
                  <div className="glass-card p-3 rounded-xl border border-red-500/20 bg-red-500/5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <p className="text-xs text-slate-300">
                        Unbanked Airtel Money: <strong className="text-red-400">{formatUGX(allPendingAirtel)}</strong>
                        {isMonday ? ' — Authorized for Monday bank deposit' : ' — Emptied on Mondays to the bank'}
                      </p>
                    </div>
                    {isMonday && (
                      <button
                        onClick={handleEmptyAirtelToBank}
                        className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5 shrink-0 bg-red-600 hover:bg-red-700"
                      >
                        <Check size={13} /> Empty to Bank
                      </button>
                    )}
                  </div>
                )}`;

if (content.includes(targetAirtelBanner)) {
  content = content.replace(targetAirtelBanner, replacementAirtelBanner);
  console.log('Airtel banner replaced with conditional display');
}

fs.writeFileSync(file, content, 'utf8');
console.log('Sacco index updated with Bank banked/pending and conditional Airtel banner!');

