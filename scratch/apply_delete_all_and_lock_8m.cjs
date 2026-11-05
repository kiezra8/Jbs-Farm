const fs = require('fs');

// 1. Update src/store/useSaccoStore.js
let store = fs.readFileSync('src/store/useSaccoStore.js', 'utf8');

// In addInvestorRecord: lock programAmt to 8,000,000
store = store.replace(
  'const programAmt = Number(data.programAmount || data.program) || 8000000',
  'const programAmt = 8000000 // Strictly 8M per unit'
);

// In updateInvestorRecord: lock programAmt to 8,000,000
store = store.replace(
  'const programAmt = Number(data.programAmount || data.program || existing.programAmount) || 8000000',
  'const programAmt = 8000000 // Strictly 8M per unit'
);

// In importSmartExcel: lock investor program to 8,000,000
const oldImportProg = `          const rawProg = parseAmount(row[progCol])
          const paid = parseAmount(row[paidCol])
          
          // Target: 8M, 16M, or 4M (paired half share)
          let program = rawProg
          if (!program || program === 0) {
            if (paid > 8000000) program = 16000000
            else if (paid === 4000000 && (rawUpper.includes('&') || rawUpper.includes('PAIR') || rawUpper.includes('HALF'))) program = 4000000
            else program = 8000000
          }`;

const newImportProg = `          const paid = parseAmount(row[paidCol])
          const program = 8000000 // Strictly 8M per unit`;

if (store.includes(oldImportProg)) {
  store = store.replace(oldImportProg, newImportProg);
  console.log('✅ Locked importSmartExcel investor program to 8M strictly.');
}

fs.writeFileSync('src/store/useSaccoStore.js', store, 'utf8');
console.log('✅ Updated useSaccoStore.js with 8M program locking.');

// 2. Update src/pages/Sacco/index.jsx
let sacco = fs.readFileSync('src/pages/Sacco/index.jsx', 'utf8');

// Destructure clearDatabase if not yet done
if (!sacco.includes('clearDatabase,')) {
  sacco = sacco.replace('restoreCleanDatabase,', 'restoreCleanDatabase,\n    clearDatabase,');
}

// Add isClearAllOpen state
if (!sacco.includes('isClearAllOpen')) {
  sacco = sacco.replace(
    'const [isTxDeleteOpen, setIsTxDeleteOpen] = useState(false)',
    'const [isTxDeleteOpen, setIsTxDeleteOpen] = useState(false)\n  const [isClearAllOpen, setIsClearAllOpen] = useState(false)'
  );
}

// Update updateInvestorField calculator: lock prog to 8,000,000
const oldInvCalc = `  const updateInvestorField = (field, val) => {
    setInvestorForm(prev => {
      const updated = { ...prev, [field]: val }
      const prog = Number(field === 'programAmount' ? val : updated.programAmount) || 8000000
      const paid = Number(field === 'investmentAmount' ? val : updated.investmentAmount) || 0
      const bal = Math.max(0, prog - paid)
      const status = (bal === 0 && paid > 0) ? 'CLEARED' : (field === 'status' ? val : (updated.status || 'PENDING'))

      return {
        ...updated,
        balance: bal,
        status
      }
    })
  }`;

const newInvCalc = `  const updateInvestorField = (field, val) => {
    setInvestorForm(prev => {
      const updated = { ...prev, [field]: val }
      const prog = 8000000 // Strictly 8M per unit
      const paid = Number(field === 'investmentAmount' ? val : updated.investmentAmount) || 0
      const bal = Math.max(0, prog - paid)
      const status = (bal === 0 && paid > 0) ? 'CLEARED' : (field === 'status' ? val : (updated.status || 'PENDING'))

      return {
        ...updated,
        programAmount: prog,
        balance: bal,
        status
      }
    })
  }`;

if (sacco.includes(oldInvCalc)) {
  sacco = sacco.replace(oldInvCalc, newInvCalc);
  console.log('✅ Updated updateInvestorField calculator.');
}

// Replace Target Program Amount UI in Modal 3
const oldModalProgUI = `          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1.5">TARGET PROGRAM AMOUNT (UGX) *</label>
            <div className="grid grid-cols-3 gap-2 mb-2">
              <button
                type="button"
                onClick={() => updateInvestorField('programAmount', 8000000)}
                className={\`py-2 px-2 rounded-xl text-xs font-bold border transition-all text-center \${
                  Number(investorForm.programAmount) === 8000000
                    ? 'bg-purple-500/20 border-purple-500 text-purple-200 shadow-md shadow-purple-950/40'
                    : 'bg-white/5 border-white/10 text-slate-400 hover:text-white hover:bg-white/10'
                }\`}
              >
                <span className="block text-sm">8,000,000</span>
                <span className="text-[10px] font-normal text-slate-400">1 Unit / Single</span>
              </button>
              <button
                type="button"
                onClick={() => updateInvestorField('programAmount', 16000000)}
                className={\`py-2 px-2 rounded-xl text-xs font-bold border transition-all text-center \${
                  Number(investorForm.programAmount) === 16000000
                    ? 'bg-purple-500/20 border-purple-500 text-purple-200 shadow-md shadow-purple-950/40'
                    : 'bg-white/5 border-white/10 text-slate-400 hover:text-white hover:bg-white/10'
                }\`}
              >
                <span className="block text-sm">16,000,000</span>
                <span className="text-[10px] font-normal text-slate-400">2 Units / Double</span>
              </button>
              <button
                type="button"
                onClick={() => updateInvestorField('programAmount', 4000000)}
                className={\`py-2 px-2 rounded-xl text-xs font-bold border transition-all text-center \${
                  Number(investorForm.programAmount) === 4000000
                    ? 'bg-purple-500/20 border-purple-500 text-purple-200 shadow-md shadow-purple-950/40'
                    : 'bg-white/5 border-white/10 text-slate-400 hover:text-white hover:bg-white/10'
                }\`}
              >
                <span className="block text-sm">4,000,000</span>
                <span className="text-[10px] font-normal text-slate-400">Paired (50% Share)</span>
              </button>
            </div>
            <input
              required
              type="number"
              step="500000"
              className="input-field w-full font-mono text-purple-300 text-xs"
              value={investorForm.programAmount || ''}
              onChange={e => updateInvestorField('programAmount', e.target.value)}
              placeholder="Or enter custom target amount..."
            />
          </div>`;

const newModalProgUI = `          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">PROGRAM UNIT (UGX) *</label>
            <div className="p-3 bg-purple-500/10 border border-purple-500/30 rounded-xl flex items-center justify-between">
              <div>
                <span className="text-base font-bold text-purple-200 block font-mono">8,000,000 UGX</span>
                <span className="text-[11px] text-slate-400">Investment Club Standard Cattle Unit</span>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-purple-500/20 border border-purple-500/40 text-purple-300 text-xs font-bold">
                1 Unit = 8M
              </span>
            </div>
          </div>`;

if (sacco.includes(oldModalProgUI)) {
  sacco = sacco.replace(oldModalProgUI, newModalProgUI);
  console.log('✅ Replaced modal program UI with locked 8M unit display.');
}

// Add the Delete All SACCO Data button in the top action header
const oldHeaderButtons = `          <button 
            onClick={async () => {
              if (window.confirm('Sync with clean cloud data from Supabase? This will refresh your local view to match the cloud records.')) {
                await restoreCleanDatabase()
                alert('Local view successfully synced with clean cloud data!')
              }
            }} 
            className="btn-secondary text-slate-300 border border-white/10 flex items-center gap-1.5 py-1.5 px-3 text-xs hover:text-white"
            title="Refresh and sync local database with clean cloud records"
          >
            <ArrowRightLeft size={14} /> Sync Cloud
          </button>`;

const newHeaderButtons = `          <button 
            onClick={async () => {
              if (window.confirm('Sync with clean cloud data from Supabase? This will refresh your local view to match the cloud records.')) {
                await restoreCleanDatabase()
                alert('Local view successfully synced with clean cloud data!')
              }
            }} 
            className="btn-secondary text-slate-300 border border-white/10 flex items-center gap-1.5 py-1.5 px-3 text-xs hover:text-white"
            title="Refresh and sync local database with clean cloud records"
          >
            <ArrowRightLeft size={14} /> Sync Cloud
          </button>
          <button 
            onClick={() => setIsClearAllOpen(true)} 
            className="btn-secondary text-rose-400 border border-rose-500/40 hover:bg-rose-500/10 flex items-center gap-1.5 py-1.5 px-3 text-xs font-medium"
            title="Completely delete all SACCO data locally and in cloud to start from scratch"
          >
            <Trash2 size={14} className="text-rose-400" /> Delete All SACCO Data
          </button>`;

if (sacco.includes(oldHeaderButtons)) {
  sacco = sacco.replace(oldHeaderButtons, newHeaderButtons);
  console.log('✅ Added "Delete All SACCO Data" button in top header.');
}

// Add ConfirmDialog for isClearAllOpen before the end of the file
const oldConfirmSection = `      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        title="Confirm Deletion"
        message={\`Are you sure you want to delete "\${selectedItem?.name || 'this record'}"? This action immediately deletes it locally and updates the database.\`}
        onConfirm={async () => {
          if (!selectedItem) return
          if (activeTab === 'investors' || selectedItem.investmentAmount !== undefined) {
            await deleteInvestorRecord(selectedItem.id)
          } else {
            await deleteMember(selectedItem.id)
          }
          setIsDeleteOpen(false)
          setSelectedItem(null)
        }}
      />`;

const newConfirmSection = `      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        title="Confirm Deletion"
        message={\`Are you sure you want to delete "\${selectedItem?.name || 'this record'}"? This action immediately deletes it locally and updates the database.\`}
        onConfirm={async () => {
          if (!selectedItem) return
          if (activeTab === 'investors' || selectedItem.investmentAmount !== undefined) {
            await deleteInvestorRecord(selectedItem.id)
          } else {
            await deleteMember(selectedItem.id)
          }
          setIsDeleteOpen(false)
          setSelectedItem(null)
        }}
      />

      {/* Delete All SACCO Data Confirmation Dialog */}
      <ConfirmDialog
        isOpen={isClearAllOpen}
        onClose={() => setIsClearAllOpen(false)}
        title="Delete All SACCO Data"
        message="Are you sure you want to completely delete all SACCO records (Financial Year 1, Financial Year 2, and Investment Club)? This will wipe both local storage and the cloud database clean so you can import your Excel files fresh from a blank slate. (This does NOT touch cattle, milk, breeding, or farm finances)."
        confirmText="Yes, Delete Everything"
        onConfirm={async () => {
          await clearDatabase()
          setIsClearAllOpen(false)
          alert('All SACCO data has been completely deleted. You now have a clean slate to import your files.')
        }}
      />`;

if (sacco.includes(oldConfirmSection)) {
  sacco = sacco.replace(oldConfirmSection, newConfirmSection);
  console.log('✅ Added ConfirmDialog for Delete All SACCO Data.');
}

// Update the notice in Modal 3
const oldNotice = `<span>Investment Club targets (8M, 16M, or 4M paired) are dedicated to the cattle program. Investors do NOT pay 50,000 UGX SACCO admin fees or monthly savings unless they are registered members in Financial Year 1 or 2.</span>`;
const newNotice = `<span>Investment Club program is strictly 8,000,000 UGX per unit. Investors do NOT pay 50,000 UGX SACCO admin fees or monthly savings unless they are registered members in Financial Year 1 or 2.</span>`;
if (sacco.includes(oldNotice)) {
  sacco = sacco.replace(oldNotice, newNotice);
}

fs.writeFileSync('src/pages/Sacco/index.jsx', sacco, 'utf8');
console.log('✅ Updated src/pages/Sacco/index.jsx successfully!');

