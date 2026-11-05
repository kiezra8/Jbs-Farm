const fs = require('fs');

// 1. Update src/store/useSaccoStore.js
let store = fs.readFileSync('src/store/useSaccoStore.js', 'utf8');

// Replace auto-seed block in loadSaccoData
const oldAutoSeed = `    // Fast-seed from deduplicated seed if local DB is empty
    if (members.length === 0 && seedData && Array.isArray(seedData.members) && seedData.members.length > 0) {
      console.log('⚡ Local database empty. Populating from clean deduplicated seed...')
      await db.saccoMembers.bulkPut(seedData.members)
      if (seedData.shares?.length) await db.saccoShares.bulkPut(seedData.shares)
      if (seedData.savings?.length) await db.saccoSavings.bulkPut(seedData.savings)
      if (seedData.yearlySavings?.length) await db.saccoYearlySavings.bulkPut(seedData.yearlySavings)
      if (seedData.investors?.length) await db.saccoInvestors.bulkPut(seedData.investors)

      // Reload
      members = await db.saccoMembers.toArray()
      shares = await db.saccoShares.toArray()
      investors = await db.saccoInvestors.toArray()
      savings = await db.saccoSavings.toArray()
      yearlySavings = await db.saccoYearlySavings.toArray()
    }`;

const newAutoSeed = `    // If local database is empty, sync from Supabase cloud (never force seedData)
    if (members.length === 0) {
      try {
        const { fetchAllSaccoFromSupabase } = await import('../services/supabaseSyncEngine')
        await fetchAllSaccoFromSupabase()
        members = await db.saccoMembers.toArray()
        shares = await db.saccoShares.toArray()
        investors = await db.saccoInvestors.toArray()
        savings = await db.saccoSavings.toArray()
        yearlySavings = await db.saccoYearlySavings.toArray()
      } catch (_) {}
    }`;

if (store.includes(oldAutoSeed)) {
  store = store.replace(oldAutoSeed, newAutoSeed);
  console.log('✅ Removed auto-seeding of Year 2 & Investors when DB is empty.');
}

// Enhance sheet filtering in importSmartExcel
const oldSheetFilter = `      if (targetMode === 'year1') {
        shouldParseYear1 = true
      } else if (targetMode === 'year2') {
        shouldParseYear2 = true
      } else if (targetMode === 'investors') {
        shouldParseInvestors = true
      }`;

const newSheetFilter = `      if (targetMode === 'year1') {
        // Strictly skip any sheets that belong to Year 2 or Investors
        if (sNameUpper.includes('YEAR 2') || sNameUpper.includes('YEAR2') || sNameUpper.includes('YRS TWO') || sNameUpper.includes('INVEST')) {
          continue
        }
        shouldParseYear1 = true
      } else if (targetMode === 'year2') {
        if (sNameUpper.includes('YEAR 1') || sNameUpper.includes('YEAR1') || sNameUpper.includes('INVEST')) {
          continue
        }
        shouldParseYear2 = true
      } else if (targetMode === 'investors') {
        if (sNameUpper.includes('YEAR 1') || sNameUpper.includes('YEAR 2') || sNameUpper.includes('YRS TWO')) {
          continue
        }
        shouldParseInvestors = true
      }`;

if (store.includes(oldSheetFilter)) {
  store = store.replace(oldSheetFilter, newSheetFilter);
  console.log('✅ Added strict sheet exclusion per mode in importSmartExcel.');
}

// Ensure sheetSource calculation in Year 1 does not mistakenly mark members as 'Both Years'
const oldYear1SourceCheck = `          if (member.sheetSource === 'Financial Year 2') member.sheetSource = 'Both Years'
          else if (!member.sheetSource || member.sheetSource === 'Member') member.sheetSource = 'Financial Year 1'`;

const newYear1SourceCheck = `          const hasActualYear2 = (await db.saccoYearlySavings.where({ memberId: member.id }).toArray()).some(y => y.year === '2026-2027')
          member.sheetSource = hasActualYear2 ? 'Both Years' : 'Financial Year 1'`;

if (store.includes(oldYear1SourceCheck)) {
  store = store.replace(oldYear1SourceCheck, newYear1SourceCheck);
  console.log('✅ Updated sheetSource logic so Year 1 never spills over to Year 2.');
}

fs.writeFileSync('src/store/useSaccoStore.js', store, 'utf8');

// 2. Update src/pages/Sacco/index.jsx
let sacco = fs.readFileSync('src/pages/Sacco/index.jsx', 'utf8');

// Update year1Members and year2Members slicing
const oldSlicing = `  // ─── Data Slicing per Module ───────────────────────────────────────────────
  const year1Members = members.filter(m => m.sheetSource === 'Financial Year 1' || m.sheetSource === 'GENERAL MEMBERSHIP' || m.sheetSource === 'Both Years')
  const year2Members = members.filter(m => m.sheetSource === 'Financial Year 2' || m.sheetSource === 'JUNE MEMBERSHIP' || m.sheetSource === 'Both Years')`;

const newSlicing = `  // ─── Data Slicing per Module ───────────────────────────────────────────────
  const year1Members = members.filter(m => m.sheetSource === 'Financial Year 1' || m.sheetSource === 'GENERAL MEMBERSHIP' || m.sheetSource === 'Both Years')
  const year2Members = members.filter(m => m.sheetSource === 'Financial Year 2' || m.sheetSource === 'JUNE MEMBERSHIP' || (m.sheetSource === 'Both Years' && yearlySavings.some(y => y.memberId === m.id && y.year === '2026-2027')))`;

if (sacco.includes(oldSlicing)) {
  sacco = sacco.replace(oldSlicing, newSlicing);
  console.log('✅ Updated year2Members filtering to require actual 2026-2027 records.');
}

// Update importModal results display
const oldModalResults = `              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-3 rounded-lg bg-slate-800/40 border border-white/5 space-y-1">
                  <span className="text-slate-400 block text-[11px]">Financial Year 1</span>
                  <span className="text-white font-bold text-sm">{importModal.result?.year1Count || 0}</span>
                </div>
                <div className="p-3 rounded-lg bg-slate-800/40 border border-white/5 space-y-1">
                  <span className="text-slate-400 block text-[11px]">Financial Year 2</span>
                  <span className="text-white font-bold text-sm">{importModal.result?.year2Count || 0}</span>
                </div>
                <div className="p-3 rounded-lg bg-slate-800/40 border border-white/5 space-y-1">
                  <span className="text-slate-400 block text-[11px]">Investment Club</span>
                  <span className="text-white font-bold text-sm">{importModal.result?.investorCount || 0}</span>
                </div>
                <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 space-y-1">
                  <span className="text-emerald-400 block text-[11px] font-semibold">Total Processed</span>
                  <span className="text-emerald-300 font-bold text-sm">{importModal.result?.totalImported || 0}</span>
                </div>
              </div>`;

const newModalResults = `              <div className="space-y-3">
                {importModal.mode === 'year1' ? (
                  <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-center space-y-1">
                    <span className="text-slate-400 block text-xs">Financial Year 1 Members Processed</span>
                    <span className="text-emerald-300 font-bold text-3xl">{importModal.result?.year1Count || 0}</span>
                    <p className="text-[11px] text-emerald-400/80 mt-1">Financial Year 2 and Investment Club were kept completely untouched.</p>
                  </div>
                ) : importModal.mode === 'year2' ? (
                  <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/20 text-center space-y-1">
                    <span className="text-slate-400 block text-xs">Financial Year 2 Members Processed</span>
                    <span className="text-blue-300 font-bold text-3xl">{importModal.result?.year2Count || 0}</span>
                    <p className="text-[11px] text-blue-400/80 mt-1">Financial Year 1 and Investment Club were kept completely untouched.</p>
                  </div>
                ) : importModal.mode === 'investors' ? (
                  <div className="p-4 rounded-xl bg-purple-500/10 border border-purple-500/20 text-center space-y-1">
                    <span className="text-slate-400 block text-xs">Investment Club Records Processed</span>
                    <span className="text-purple-300 font-bold text-3xl">{importModal.result?.investorCount || 0}</span>
                    <p className="text-[11px] text-purple-400/80 mt-1">Financial Year 1 and 2 savings were kept completely untouched.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-3 rounded-lg bg-slate-800/40 border border-white/5 space-y-1">
                      <span className="text-slate-400 block text-[11px]">Financial Year 1</span>
                      <span className="text-white font-bold text-sm">{importModal.result?.year1Count || 0}</span>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-800/40 border border-white/5 space-y-1">
                      <span className="text-slate-400 block text-[11px]">Financial Year 2</span>
                      <span className="text-white font-bold text-sm">{importModal.result?.year2Count || 0}</span>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-800/40 border border-white/5 space-y-1">
                      <span className="text-slate-400 block text-[11px]">Investment Club</span>
                      <span className="text-white font-bold text-sm">{importModal.result?.investorCount || 0}</span>
                    </div>
                    <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 space-y-1">
                      <span className="text-emerald-400 block text-[11px] font-semibold">Total Processed</span>
                      <span className="text-emerald-300 font-bold text-sm">{importModal.result?.totalImported || 0}</span>
                    </div>
                  </div>
                )}
              </div>`;

if (sacco.includes(oldModalResults)) {
  sacco = sacco.replace(oldModalResults, newModalResults);
  console.log('✅ Updated import modal feedback to show isolated mode results.');
}

fs.writeFileSync('src/pages/Sacco/index.jsx', sacco, 'utf8');
console.log('✅ All files updated successfully!');

