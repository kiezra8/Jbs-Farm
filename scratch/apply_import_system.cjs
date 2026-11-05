const fs = require('fs');

// 1. Update useSaccoStore.js
let storeCode = fs.readFileSync('src/store/useSaccoStore.js', 'utf8');
const startMarker = '  importSmartExcel: async (workbookOrBuffer) => {';
const sIdx = storeCode.indexOf(startMarker);

if (sIdx !== -1) {
  const endMarker = '\n}))';
  const newImport = `  importSmartExcel: async (workbookOrBuffer) => {
    set({ loading: true })
    const now = new Date().toISOString()
    const XLSXModule = await import('xlsx')
    const XLSX = XLSXModule.default || XLSXModule

    let wb = workbookOrBuffer
    if (workbookOrBuffer instanceof ArrayBuffer || typeof workbookOrBuffer === 'string' || (workbookOrBuffer && workbookOrBuffer.byteLength)) {
      wb = XLSX.read(workbookOrBuffer, { type: typeof workbookOrBuffer === 'string' ? 'binary' : 'array' })
    }

    if (!wb || !wb.SheetNames || wb.SheetNames.length === 0) {
      set({ loading: false })
      throw new Error('Invalid Excel file: No sheets found')
    }

    const parseAmount = (val) => {
      if (typeof val === 'number') return isNaN(val) ? 0 : val
      if (!val) return 0
      const clean = String(val).replace(/[^0-9.-]/g, '').trim()
      const num = parseFloat(clean)
      return isNaN(num) ? 0 : num
    }

    let year1Count = 0
    let year2Count = 0
    let investorCount = 0

    // Load existing members from database to deduplicate against
    const existingMembers = await db.saccoMembers.toArray()
    const memberMap = new Map()
    for (const m of existingMembers) {
      const k = getSortedWords(m.name)
      if (k) memberMap.set(k, m)
    }

    const membersToPutMap = new Map()
    const sharesToPut = []
    const savingsToPut = []
    const yearlyToPut = []
    const investorsToPut = []

    const getOrCreateMember = (rawName, defaultCats = ['Saving Member'], defaultSource = 'Member') => {
      const cName = cleanName(rawName)
      const key = getSortedWords(cName)
      if (!key) return null

      if (memberMap.has(key)) {
        return memberMap.get(key)
      }

      const newId = crypto.randomUUID()
      const newMem = {
        id: newId,
        name: cName,
        phone: '',
        nin: '',
        category: defaultCats,
        photo: '',
        correctBalance: 0,
        jan: 0, feb: 0, mar: 0, apr: 0, may: 0, jun: 0,
        jul: 0, aug: 0, sep: 0, oct: 0, nov: 0, dec: 0,
        total: 0,
        shares: 0,
        admin: 50000,
        savings: 0,
        mandatory: 0,
        withdrawable: 0,
        requested: 0,
        difference: 0,
        noOfShares: 1,
        sheetSource: defaultSource,
        createdAt: now
      }
      memberMap.set(key, newMem)
      membersToPutMap.set(newMem.id, newMem)
      sharesToPut.push({ id: crypto.randomUUID(), memberId: newId, shareCount: 1, createdAt: now })
      savingsToPut.push({ id: crypto.randomUUID(), memberId: newId, savingAmount: 0, updatedAt: now })
      return newMem
    }

    for (const sheetName of wb.SheetNames) {
      const ws = wb.Sheets[sheetName]
      if (!ws) continue
      const rawRows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' })
      if (!rawRows || rawRows.length === 0) continue

      let headerIdx = -1
      for (let r = 0; r < Math.min(10, rawRows.length); r++) {
        if (rawRows[r] && rawRows[r].some(c => {
          const s = String(c).trim().toUpperCase()
          return s === 'NAMES' || s === 'NAME' || s.includes('MEMBER') || s.includes('NAME')
        })) {
          headerIdx = r
          break
        }
      }
      if (headerIdx === -1) {
        if (rawRows.length > 2) headerIdx = 1
        else headerIdx = 0
      }

      const headers = (rawRows[headerIdx] || []).map(h => String(h).trim().toUpperCase())
      const isInvestment = headers.includes('PROGRAM') || headers.includes('PAID') || sheetName.toUpperCase().includes('INVEST') || headers.some(h => h.includes('PROGRAM') || h.includes('PAID'))
      const isYear1 = headers.some(h => h.includes('CORRECT BALANCE')) || String(rawRows[0]?.[1] || '').toUpperCase().includes('FULLY PAID') || sheetName.toUpperCase().includes('YEAR 1') || sheetName.toUpperCase().includes('YEAR1')
      const isYear2 = !isInvestment && !isYear1

      let nameCol = headers.findIndex(h => h === 'NAMES' || h === 'NAME' || h === 'MEMBER NAME' || h === 'FULL NAME')
      if (nameCol === -1) {
        nameCol = headers.findIndex(h => h.includes('MEMBER') || h.includes('NAME'))
      }
      if (nameCol === -1) {
        nameCol = 1
      }

      if (isInvestment) {
        let progCol = headers.findIndex(h => h.includes('PROGRAM') || h.includes('AMOUNT'))
        let paidCol = headers.findIndex(h => h.includes('PAID') || h.includes('INVEST'))
        let balCol = headers.findIndex(h => h.includes('BALANCE'))
        let statusCol = headers.findIndex(h => h.includes('STATUS'))

        if (progCol === -1) progCol = 2
        if (paidCol === -1) paidCol = 3
        if (balCol === -1) balCol = 4
        if (statusCol === -1) statusCol = 5

        for (let r = headerIdx + 1; r < rawRows.length; r++) {
          const row = rawRows[r]
          if (!row) continue
          const rawName = String(row[nameCol] || '').trim()
          if (!rawName || rawName.toUpperCase() === 'TOTALS' || rawName.toUpperCase() === 'TOTAL') continue
          const rawUpper = rawName.toUpperCase()
          const isNewFarmer = rawUpper.includes('FARM') || rawUpper.includes('COW') || rawUpper.includes('HEIFER') || String(row[progCol] || '').toUpperCase().includes('FARM')
          const investorType = isNewFarmer ? 'New Farmer' : 'Money Maker'

          const member = getOrCreateMember(rawName, ['Saving Member', investorType], 'INVESTMENT PHASE')
          if (!member) continue

          let cats = normalizeCategoryArray(member.category).filter(c => c !== 'Investor')
          if (!cats.includes(investorType)) cats.push(investorType)
          member.category = cats
          membersToPutMap.set(member.id, member)

          const program = parseAmount(row[progCol]) || 8000000
          const paid = parseAmount(row[paidCol])
          const balance = parseAmount(row[balCol]) || Math.max(0, program - paid)
          const status = String(row[statusCol] || (balance === 0 && paid > 0 ? 'CLEARED' : 'PENDING')).trim()
          const isCleared = (balance === 0 && paid > 0) || status.toUpperCase() === 'CLEARED'

          investorsToPut.push({
            id: crypto.randomUUID(),
            memberId: member.id,
            name: member.name,
            category: investorType,
            investorType,
            investmentPhase: 'Phase 1 & 2',
            marketingStrategy: false,
            investmentAmount: paid,
            programAmount: program,
            balance,
            status: isCleared ? 'CLEARED' : 'PENDING',
            moneyMakerAmount: 0,
            cowsPerYear: 0,
            createdAt: now
          })
          investorCount++
        }
      } else if (isYear1) {
        const findCol = (kw) => headers.findIndex(h => h.includes(kw))
        let balCol = findCol('CORRECT BALANCE')
        let janCol = findCol('JAN')
        let febCol = findCol('FEB')
        let marCol = findCol('MAR')
        let aprCol = findCol('APR')
        let mayCol = findCol('MAY')
        let junCol = findCol('JUN')
        let julCol = findCol('JUL')
        let augCol = findCol('AUG')
        let sepCol = findCol('SEP')
        let octCol = findCol('OCT')
        let novCol = findCol('NOV')
        let decCol = findCol('DEC')
        let totalCol = findCol('TOTAL')
        let sharesCol = findCol('SHARES')
        let adminCol = findCol('ADMIN')
        let savingsCol = findCol('SAVINGS')
        let mandCol = findCol('MANDATORY')
        let withCol = findCol('WITHDRAW')
        let reqCol = findCol('REQUEST')
        let diffCol = findCol('DIFFERENCE')
        let noSharesCol = findCol('NO OF SHARE')

        if (balCol === -1) balCol = 2
        if (janCol === -1) janCol = 3
        if (febCol === -1) febCol = 4
        if (marCol === -1) marCol = 5
        if (aprCol === -1) aprCol = 6
        if (mayCol === -1) mayCol = 7
        if (junCol === -1) junCol = 8
        if (julCol === -1) julCol = 9
        if (augCol === -1) augCol = 10
        if (sepCol === -1) sepCol = 11
        if (octCol === -1) octCol = 12
        if (novCol === -1) novCol = 13
        if (decCol === -1) decCol = 14
        if (totalCol === -1) totalCol = 15
        if (sharesCol === -1) sharesCol = 16
        if (adminCol === -1) adminCol = 17
        if (savingsCol === -1) savingsCol = 18
        if (mandCol === -1) mandCol = 19
        if (withCol === -1) withCol = 20
        if (reqCol === -1) reqCol = 21
        if (diffCol === -1) diffCol = 22
        if (noSharesCol === -1) noSharesCol = 23

        for (let r = headerIdx + 1; r < rawRows.length; r++) {
          const row = rawRows[r]
          if (!row) continue
          const rawName = String(row[nameCol] || '').trim()
          if (!rawName || rawName.toUpperCase() === 'TOTALS' || rawName.toUpperCase() === 'TOTAL') continue
          const member = getOrCreateMember(rawName, ['Saving Member'], 'Financial Year 1')
          if (!member) continue

          const correctBalance = parseAmount(row[balCol])
          const jan = parseAmount(row[janCol])
          const feb = parseAmount(row[febCol])
          const mar = parseAmount(row[marCol])
          const apr = parseAmount(row[aprCol])
          const may = parseAmount(row[mayCol])
          const jun = parseAmount(row[junCol])
          const jul = parseAmount(row[julCol])
          const aug = parseAmount(row[augCol])
          const sep = parseAmount(row[sepCol])
          const oct = parseAmount(row[octCol])
          const nov = parseAmount(row[novCol])
          const dec = parseAmount(row[decCol])
          const total = parseAmount(row[totalCol]) || (correctBalance + jan + feb + mar + apr + may + jun + jul + aug + sep + oct + nov + dec)
          const sharesAmt = parseAmount(row[sharesCol])
          const admin = parseAmount(row[adminCol]) || 50000
          const savings = parseAmount(row[savingsCol])
          const withdrawable = parseAmount(row[withCol])
          const mandatory = parseAmount(row[mandCol]) || Math.max(0, savings - withdrawable)
          const requested = parseAmount(row[reqCol])
          const difference = parseAmount(row[diffCol]) || (total - (sharesAmt + admin + savings))
          const noOfShares = parseAmount(row[noSharesCol]) || Math.max(1, Math.floor(sharesAmt / 100000))

          if (member.sheetSource === 'Financial Year 2') member.sheetSource = 'Both Years'
          else if (!member.sheetSource || member.sheetSource === 'Member') member.sheetSource = 'Financial Year 1'

          member.correctBalance = correctBalance
          member.jan = jan; member.feb = feb; member.mar = mar; member.apr = apr; member.may = may; member.jun = jun
          member.jul = jul; member.aug = aug; member.sep = sep; member.oct = oct; member.nov = nov; member.dec = dec
          member.total = total
          member.shares = sharesAmt
          member.admin = admin
          member.savings = savings
          member.mandatory = mandatory
          member.withdrawable = withdrawable
          member.requested = requested
          member.difference = difference
          member.noOfShares = noOfShares
          membersToPutMap.set(member.id, member)

          yearlyToPut.push({ id: crypto.randomUUID(), memberId: member.id, year: '2026', jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec, total, createdAt: now })
          year1Count++
        }
      } else {
        // Year 2
        const findCol = (kw) => headers.findIndex(h => h.includes(kw))
        let janCol = findCol('JAN')
        let febCol = findCol('FEB')
        let marCol = findCol('MAR')
        let aprCol = findCol('APR')
        let mayCol = findCol('MAY')
        let junCol = findCol('JUN')
        let julCol = findCol('JUL')
        let augCol = findCol('AUG')
        let sepCol = findCol('SEP')
        let octCol = findCol('OCT')
        let novCol = findCol('NOV')
        let decCol = findCol('DEC')
        let totalCol = findCol('TOTAL')
        let sharesCol = findCol('SHARES')
        let adminCol = findCol('ADMIN')
        let savingsCol = findCol('SAVINGS')
        let mandCol = findCol('MANDATORY')
        let withCol = findCol('WITHDRAW')
        let diffCol = findCol('DIFFERENCE')
        let reqCol = findCol('REQUEST')
        let noSharesCol = findCol('NO OF SHARE')

        if (janCol === -1) janCol = 2
        if (febCol === -1) febCol = 3
        if (marCol === -1) marCol = 4
        if (aprCol === -1) aprCol = 5
        if (mayCol === -1) mayCol = 6
        if (junCol === -1) junCol = 7
        if (julCol === -1) julCol = 8
        if (augCol === -1) augCol = 9
        if (sepCol === -1) sepCol = 10
        if (octCol === -1) octCol = 11
        if (novCol === -1) novCol = 12
        if (decCol === -1) decCol = 13
        if (totalCol === -1) totalCol = 14
        if (sharesCol === -1) sharesCol = 15
        if (adminCol === -1) adminCol = 16
        if (savingsCol === -1) savingsCol = 17
        if (mandCol === -1) mandCol = 18
        if (withCol === -1) withCol = 19
        if (diffCol === -1) diffCol = 20
        if (reqCol === -1) reqCol = 21
        if (noSharesCol === -1) noSharesCol = 22

        for (let r = headerIdx + 1; r < rawRows.length; r++) {
          const row = rawRows[r]
          if (!row) continue
          const rawName = String(row[nameCol] || '').trim()
          if (!rawName || rawName.toUpperCase() === 'TOTALS' || rawName.toUpperCase() === 'TOTAL') continue
          const member = getOrCreateMember(rawName, ['Saving Member'], 'Financial Year 2')
          if (!member) continue

          const jan = parseAmount(row[janCol])
          const feb = parseAmount(row[febCol])
          const mar = parseAmount(row[marCol])
          const apr = parseAmount(row[aprCol])
          const may = parseAmount(row[mayCol])
          const jun = parseAmount(row[junCol])
          const jul = parseAmount(row[julCol])
          const aug = parseAmount(row[augCol])
          const sep = parseAmount(row[sepCol])
          const oct = parseAmount(row[octCol])
          const nov = parseAmount(row[novCol])
          const dec = parseAmount(row[decCol])
          const total = parseAmount(row[totalCol]) || (jan + feb + mar + apr + may + jun + jul + aug + sep + oct + nov + dec)
          const sharesAmt = parseAmount(row[sharesCol])
          const admin = parseAmount(row[adminCol]) || 50000
          const savings = parseAmount(row[savingsCol])
          const withdrawable = parseAmount(row[withCol])
          const mandatory = parseAmount(row[mandCol]) || Math.max(0, savings - withdrawable)
          const difference = parseAmount(row[diffCol]) || (total - (sharesAmt + admin + savings))
          const requested = parseAmount(row[reqCol])
          const noOfShares = parseAmount(row[noSharesCol]) || Math.max(1, Math.floor(sharesAmt / 100000))

          if (member.sheetSource === 'Financial Year 1') {
            member.sheetSource = 'Both Years'
            member.total += total
            member.shares = Math.max(member.shares, sharesAmt)
            member.noOfShares = Math.max(member.noOfShares, noOfShares)
          } else if (!member.sheetSource || member.sheetSource === 'Member') {
            member.sheetSource = 'Financial Year 2'
            member.jan = jan; member.feb = feb; member.mar = mar; member.apr = apr; member.may = may; member.jun = jun
            member.jul = jul; member.aug = aug; member.sep = sep; member.oct = oct; member.nov = nov; member.dec = dec
            member.total = total
            member.shares = sharesAmt
            member.admin = admin
            member.savings = savings
            member.mandatory = mandatory
            member.withdrawable = withdrawable
            member.difference = difference
            member.requested = requested
            member.noOfShares = noOfShares
          }
          membersToPutMap.set(member.id, member)

          yearlyToPut.push({ id: crypto.randomUUID(), memberId: member.id, year: '2026-2027', jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec, total, createdAt: now })
          year2Count++
        }
      }
    }

    const membersToPut = Array.from(membersToPutMap.values())

    // 1. Instant local write into IndexedDB (takes ~20ms)
    if (membersToPut.length > 0) {
      await db.saccoMembers.bulkPut(membersToPut)
      if (sharesToPut.length > 0) await db.saccoShares.bulkPut(sharesToPut)
      if (savingsToPut.length > 0) await db.saccoSavings.bulkPut(savingsToPut)
      if (yearlyToPut.length > 0) await db.saccoYearlySavings.bulkPut(yearlyToPut)
    }
    if (investorsToPut.length > 0) {
      await db.saccoInvestors.bulkPut(investorsToPut)
    }

    // 2. Immediately refresh UI store so user sees data in real time
    await get().loadSaccoData()
    set({ loading: false })

    // 3. Fast non-blocking cloud push for ONLY the imported delta
    ;(async () => {
      try {
        const { supabase } = await import('../services/supabaseClient')
        if (membersToPut.length > 0) {
          for (let i = 0; i < membersToPut.length; i += 300) {
            await supabase.from('saccoMembers').upsert(membersToPut.slice(i, i + 300), { onConflict: 'id' })
          }
        }
        if (sharesToPut.length > 0) {
          for (let i = 0; i < sharesToPut.length; i += 300) {
            await supabase.from('saccoShares').upsert(sharesToPut.slice(i, i + 300), { onConflict: 'id' })
          }
        }
        if (savingsToPut.length > 0) {
          for (let i = 0; i < savingsToPut.length; i += 300) {
            await supabase.from('saccoSavings').upsert(savingsToPut.slice(i, i + 300), { onConflict: 'id' })
          }
        }
        if (yearlyToPut.length > 0) {
          const allowed = ['id', 'memberId', 'year', 'jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec', 'total', 'createdAt']
          const cleanYearly = yearlyToPut.map(y => {
            const clean = { ...y }
            for (const k of Object.keys(clean)) {
              if (!allowed.includes(k)) delete clean[k]
            }
            return clean
          })
          for (let i = 0; i < cleanYearly.length; i += 300) {
            await supabase.from('saccoYearlySavings').upsert(cleanYearly.slice(i, i + 300), { onConflict: 'id' })
          }
        }
        if (investorsToPut.length > 0) {
          for (let i = 0; i < investorsToPut.length; i += 300) {
            await supabase.from('saccoInvestors').upsert(investorsToPut.slice(i, i + 300), { onConflict: 'id' })
          }
        }
      } catch (e) {
        console.warn('Background Supabase push error:', e)
      }
    })()

    return {
      success: true,
      totalImported: membersToPut.length + investorsToPut.length,
      year1Count,
      year2Count,
      investorCount
    }
  }`;

  storeCode = storeCode.slice(0, sIdx) + newImport + '\n}))';
  fs.writeFileSync('src/store/useSaccoStore.js', storeCode, 'utf8');
  console.log('✅ Updated useSaccoStore.js with robust and fast importSmartExcel!');
}

// 2. Update src/pages/Sacco/index.jsx
let saccoCode = fs.readFileSync('src/pages/Sacco/index.jsx', 'utf8');

// Ensure Lucide icons include Loader2 and AlertCircle
if (!saccoCode.includes('Loader2')) {
  saccoCode = saccoCode.replace(
    "import { Plus, Search, Filter, Upload, Edit2, Trash2, Building2, Users, Coins, TrendingUp, Wallet, PiggyBank, DollarSign, Download, FileText, FileSpreadsheet, CheckCircle2, Clock, ArrowRightLeft, Sprout, Banknote } from 'lucide-react'",
    "import { Plus, Search, Filter, Upload, Edit2, Trash2, Building2, Users, Coins, TrendingUp, Wallet, PiggyBank, DollarSign, Download, FileText, FileSpreadsheet, CheckCircle2, Clock, ArrowRightLeft, Sprout, Banknote, Loader2, AlertCircle } from 'lucide-react'"
  );
}

// Add importModal state after initialTxForm state
if (!saccoCode.includes('importModal')) {
  saccoCode = saccoCode.replace(
    "const [txForm, setTxForm] = useState(initialTxForm)",
    `const [txForm, setTxForm] = useState(initialTxForm)\n  const [importModal, setImportModal] = useState({ isOpen: false, loading: false, fileName: '', step: '', result: null, error: null })`
  );
}

// Replace handleUniversalImport
const oldImportHandler = `  // ─── Smart Excel Import Handler ─────────────────────────────────────────────
  const handleUniversalImport = (e) => {
    const file = e.target.files[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = async (evt) => {
      try {
        const res = await importSmartExcel(evt.target.result)
        alert(\`Successfully imported \${res.totalImported} records!\\n\\n• Financial Year 1: \${res.year1Count}\\n• Financial Year 2: \${res.year2Count}\\n• Investment Club: \${res.investorCount}\`)
      } catch (err) {
        console.error('Import error:', err)
        alert('Failed to parse Excel file: ' + err.message)
      }
      e.target.value = null
    }
    reader.readAsArrayBuffer(file)
  }`;

const newImportHandler = `  // ─── Smart Excel Import Handler ─────────────────────────────────────────────
  const handleUniversalImport = (e) => {
    const file = e.target.files[0]
    if (!file) return

    setImportModal({
      isOpen: true,
      loading: true,
      fileName: file.name,
      step: 'Reading Excel workbook...',
      result: null,
      error: null
    })

    const reader = new FileReader()
    reader.onload = async (evt) => {
      try {
        setImportModal(prev => ({ ...prev, step: 'Analyzing sheets and matching members...' }))
        await new Promise(r => setTimeout(r, 60))
        const res = await importSmartExcel(evt.target.result)
        setImportModal({
          isOpen: true,
          loading: false,
          fileName: file.name,
          step: 'Import complete!',
          result: res,
          error: null
        })
      } catch (err) {
        console.error('Import error:', err)
        setImportModal({
          isOpen: true,
          loading: false,
          fileName: file.name,
          step: 'Error importing file',
          result: null,
          error: err.message || 'Failed to parse Excel file'
        })
      }
      e.target.value = null
    }
    reader.onerror = () => {
      setImportModal({
        isOpen: true,
        loading: false,
        fileName: file.name,
        step: 'Error',
        result: null,
        error: 'Could not read file from disk'
      })
      e.target.value = null
    }
    reader.readAsArrayBuffer(file)
  }`;

if (saccoCode.includes('// ─── Smart Excel Import Handler ───')) {
  saccoCode = saccoCode.replace(oldImportHandler, newImportHandler);
}

// Add the Import Modal markup before the final closing tag
const modalMarkup = `
      {/* Excel Import Progress & Result Dialog */}
      <Modal
        isOpen={importModal.isOpen}
        onClose={() => {
          if (!importModal.loading) {
            setImportModal(prev => ({ ...prev, isOpen: false }))
          }
        }}
        title="Excel Data Import"
        size="sm"
      >
        <div className="py-2">
          {importModal.loading ? (
            <div className="flex flex-col items-center justify-center text-center py-6 space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-white">Importing Spreadsheet</h3>
                <p className="text-xs text-emerald-400 font-medium">{importModal.step}</p>
                <p className="text-xs text-slate-400 truncate max-w-xs">{importModal.fileName}</p>
              </div>
              <p className="text-[11px] text-slate-500 max-w-xs">
                Matching names, deduplicating records, and updating your local offline ledger.
              </p>
            </div>
          ) : importModal.error ? (
            <div className="flex flex-col items-center justify-center text-center py-4 space-y-4">
              <div className="w-16 h-16 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center">
                <AlertCircle className="w-8 h-8 text-rose-400" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-white">Import Failed</h3>
                <p className="text-xs text-rose-400 max-w-xs">{importModal.error}</p>
              </div>
              <button
                type="button"
                onClick={() => setImportModal(prev => ({ ...prev, isOpen: false }))}
                className="btn-secondary py-2 px-5 text-xs w-full mt-2"
              >
                Close
              </button>
            </div>
          ) : (
            <div className="space-y-4 py-2">
              <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
                <div>
                  <h3 className="text-sm font-semibold text-white">Import Completed</h3>
                  <p className="text-xs text-slate-400 truncate max-w-[240px]">{importModal.fileName}</p>
                </div>
              </div>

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

              <p className="text-[11px] text-slate-400 bg-slate-800/30 p-2.5 rounded-lg border border-white/5">
                All records have been updated in your local offline ledger. Cloud synchronization is streaming automatically in the background.
              </p>

              <button
                type="button"
                onClick={() => setImportModal(prev => ({ ...prev, isOpen: false }))}
                className="btn-primary py-2 px-5 text-xs w-full"
              >
                Done
              </button>
            </div>
          )}
        </div>
      </Modal>
`;

if (!saccoCode.includes('Excel Import Progress & Result Dialog')) {
  const targetClosing = '      {/* Member Details Modal */}';
  saccoCode = saccoCode.replace(targetClosing, modalMarkup + '\n' + targetClosing);
  fs.writeFileSync('src/pages/Sacco/index.jsx', saccoCode, 'utf8');
  console.log('✅ Updated src/pages/Sacco/index.jsx with import modal UI!');
} else {
  fs.writeFileSync('src/pages/Sacco/index.jsx', saccoCode, 'utf8');
  console.log('✅ Updated src/pages/Sacco/index.jsx handlers!');
}

