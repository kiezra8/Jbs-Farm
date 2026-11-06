const fs = require('fs');

// 1. Update MemberDetailsModal.jsx
let modalPath = 'c:/Users/israe/Documents/Jbs-Farm/src/pages/Sacco/MemberDetailsModal.jsx';
let modalContent = fs.readFileSync(modalPath, 'utf8');

// Add Trash2, RotateCcw to lucide-react imports if not there
if (!modalContent.includes('RotateCcw')) {
  modalContent = modalContent.replace(
    "import { Users, Coins, PiggyBank, TrendingUp, Save, List, Plus, Edit2, AlertCircle } from 'lucide-react'",
    "import { Users, Coins, PiggyBank, TrendingUp, Save, List, Plus, Edit2, AlertCircle, Trash2, RotateCcw } from 'lucide-react'"
  );
}

// Add deleteTransaction, toggleBankedStatus from useSaccoStore
modalContent = modalContent.replace(
  "updateInvestor, getMemberTransactions, addTransaction\n  } = useSaccoStore()",
  "updateInvestor, getMemberTransactions, addTransaction, deleteTransaction, toggleBankedStatus\n  } = useSaccoStore()"
);

// Update Remaining Balance in Investor tab:
// Old: {isCleared ? (<span className="text-emerald-400">Nill (Cleared)</span>) : (<span className="text-red-400">{formatUGX(remBal)}</span>)}
// New: show 0 balance and a green sign that it has been banked if isCleared
const oldRemBal = `{isCleared ? (
                      <span className="text-emerald-400">Nill (Cleared)</span>
                    ) : (
                      <span className="text-red-400">{formatUGX(remBal)}</span>
                    )}`;

const newRemBal = `{isCleared ? (
                      <div className="flex items-center gap-1.5 text-emerald-400 font-bold">
                        <span>0 UGX</span>
                        <span className="text-xs bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-500/30 flex items-center gap-1">
                          ✓ Banked
                        </span>
                      </div>
                    ) : (
                      <span className="text-red-400 font-bold">{formatUGX(remBal)}</span>
                    )}`;

if (modalContent.includes(oldRemBal)) {
  modalContent = modalContent.replace(oldRemBal, newRemBal);
}

// In MemberDetailsModal history list, add Bank toggle option and Reverse / Delete button
const oldHistoryRow = `<div className="text-right">
                        <p className={\`font-bold \${tx.type === 'Income' ? 'text-emerald-400' : 'text-red-400'}\`}>
                          {tx.type === 'Income' ? '+' : '-'}{formatUGX(tx.amount)}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {tx.paymentMethod} {tx.isBanked ? <span className="text-emerald-400">(Banked)</span> : ''}
                        </p>
                      </div>`;

const newHistoryRow = `<div className="text-right flex items-center gap-3">
                        <div>
                          <p className={\`font-bold \${tx.type === 'Income' ? 'text-emerald-400' : 'text-red-400'}\`}>
                            {tx.type === 'Income' ? '+' : '-'}{formatUGX(tx.amount)}
                          </p>
                          <div className="flex items-center justify-end gap-1.5 mt-0.5">
                            <span className="text-[10px] text-slate-400">{tx.paymentMethod || 'Cash'}</span>
                            <button
                              type="button"
                              onClick={async () => {
                                if (toggleBankedStatus) await toggleBankedStatus(tx.id)
                              }}
                              className={\`text-[9px] px-1.5 py-0.5 rounded font-semibold border transition-all \${
                                tx.isBanked
                                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/30'
                                  : 'bg-orange-500/15 text-orange-300 border-orange-500/30 hover:bg-orange-500/25'
                              }\`}
                              title="Toggle Banked status on this transaction"
                            >
                              {tx.isBanked ? '✓ Banked' : 'Bank'}
                            </button>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            if (window.confirm(\`Reverse and delete this transaction of \${formatUGX(tx.amount)} for \${member.name}? This will sync and update immediately across all devices.\`)) {
                              await deleteTransaction(tx.id)
                            }
                          }}
                          className="p-1.5 rounded-lg hover:bg-red-500/20 text-slate-500 hover:text-red-400 transition-colors"
                          title="Reverse / Delete Transaction"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>`;

if (modalContent.includes(oldHistoryRow)) {
  modalContent = modalContent.replace(oldHistoryRow, newHistoryRow);
}

fs.writeFileSync(modalPath, modalContent, 'utf8');
console.log('MemberDetailsModal.jsx updated successfully!');

