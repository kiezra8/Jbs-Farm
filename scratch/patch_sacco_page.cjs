const fs = require('fs');

let saccoPath = 'c:/Users/israe/Documents/Jbs-Farm/src/pages/Sacco/index.jsx';
let sacco = fs.readFileSync(saccoPath, 'utf8');

// 1. Remove words below SACCO Management: <p className="text-slate-400 text-xs">JB's Team 100 Modern Farmers SACCO &amp; Investment Club Ledger</p>
const targetHeaderDesc = `<p className="text-slate-400 text-xs">JB's Team 100 Modern Farmers SACCO &amp; Investment Club Ledger</p>`;
if (sacco.includes(targetHeaderDesc)) {
  sacco = sacco.replace(targetHeaderDesc, '');
  console.log('Removed description below SACCO Management');
}

// 2. Remove universal excel button and sync cloud button from top toolbar
// Target:
// <button onClick={() => universalExcelRef.current?.click()} ... Universal Excel </button>
// <button onClick={async () => { const res = await restoreCleanDatabase() ... Sync Cloud </button>
const targetUniversalExcel = `<button 
            onClick={() => universalExcelRef.current?.click()} 
            className="btn-secondary text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5 py-1.5 px-3 text-xs"
            title="Import a multi-sheet Excel workbook to auto-merge data"
          >
            <Upload size={14} /> Universal Excel
          </button>`;

const targetSyncCloud = `<button 
            onClick={async () => {
              const res = await restoreCleanDatabase()
              if (res?.success) {
                alert('Cloud synchronization complete! All members, investors, and records are up to date across all devices.')
              }
            }} 
            className="btn-secondary text-slate-300 border border-white/10 flex items-center gap-1.5 py-1.5 px-3 text-xs hover:text-white"
            title="Refresh and sync local database with cloud records across all devices"
          >
            <ArrowRightLeft size={14} /> Sync Cloud
          </button>`;

if (sacco.includes(targetUniversalExcel)) {
  sacco = sacco.replace(targetUniversalExcel, '');
  console.log('Removed Universal Excel button');
}

if (sacco.includes(targetSyncCloud)) {
  sacco = sacco.replace(targetSyncCloud, '');
  console.log('Removed Sync Cloud button');
}

// 3. Make sure the transaction history of the ledger ONLY shows history for that day,
// and to see other days you tap that day on the calendar
// Currently:
// if (ledgerDateFilter) { filteredTx = filteredTx.filter(t => (t.date || '').startsWith(ledgerDateFilter)) }
// Change to: ALWAYS filter by activeDate (which defaults to todayStr if ledgerDateFilter is not set, or the picked calendar day)
const targetFilterLogic = `            if (ledgerDateFilter) {
              filteredTx = filteredTx.filter(t => (t.date || '').startsWith(ledgerDateFilter))
            }`;

const replacementFilterLogic = `            // Strictly show history for that day only (defaults to today; tap calendar to see other days)
            const activeLedgerDay = ledgerDateFilter || format(new Date(), 'yyyy-MM-dd')
            filteredTx = filteredTx.filter(t => (t.date || '').startsWith(activeLedgerDay))`;

if (sacco.includes(targetFilterLogic)) {
  sacco = sacco.replace(targetFilterLogic, replacementFilterLogic);
  console.log('Updated Accounts Ledger table to strictly filter by the selected calendar day');
}

// Also add a clean reverse transaction confirmation handler
const targetDeleteTx = `<button onClick={() => deleteTransaction(row.id)} className="p-1 text-slate-500 hover:text-red-400" title="Delete">
                      <Trash2 size={13} />
                    </button>`;

const replacementDeleteTx = `<button 
                      onClick={async () => {
                        if (window.confirm(\`Reverse and delete this transaction of \${formatUGX(row.amount)}? This change will sync immediately across all devices.\`)) {
                          await deleteTransaction(row.id)
                        }
                      }} 
                      className="p-1 text-slate-500 hover:text-red-400 transition-colors" 
                      title="Reverse / Delete Transaction"
                    >
                      <Trash2 size={13} />
                    </button>`;

if (sacco.includes(targetDeleteTx)) {
  sacco = sacco.replace(targetDeleteTx, replacementDeleteTx);
  console.log('Added reverse/delete confirmation in Accounts Ledger');
}

fs.writeFileSync(saccoPath, sacco, 'utf8');
console.log('Sacco/index.jsx updated successfully!');
