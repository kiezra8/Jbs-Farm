const fs = require('fs');

// 1. Patch src/services/supabaseSyncEngine.js to clear local Dexie before bulkPut in fetchAllSaccoFromSupabase
let syncEngineCode = fs.readFileSync('src/services/supabaseSyncEngine.js', 'utf8');
const oldBulkPut = `          await db[dexieTable].bulkPut(cleanData)
          console.log(\`✅ Loaded \${cleanData.length} records into local [\${dexieTable}]\`)`;

const newBulkPut = `          await db[dexieTable].clear()
          await db[dexieTable].bulkPut(cleanData)
          console.log(\`✅ Cleared and loaded \${cleanData.length} clean records into local [\${dexieTable}]\`)`;

if (syncEngineCode.includes(oldBulkPut)) {
  syncEngineCode = syncEngineCode.replace(oldBulkPut, newBulkPut);
  fs.writeFileSync('src/services/supabaseSyncEngine.js', syncEngineCode, 'utf8');
  console.log('✅ Updated supabaseSyncEngine.js to cleanly replace local data on fetch.');
}

// 2. Patch src/store/useSaccoStore.js
let storeCode = fs.readFileSync('src/store/useSaccoStore.js', 'utf8');

// Fix lines 208-227 where shares and savings were auto-created for ALL members including pure investors
const oldAutoCreateShares = `    // Check if every member has a shares and savings record. If not, create them.
    for (const member of members) {
      let share = shares.find(s => s.memberId === member.id)`;

const newAutoCreateShares = `    // Check if saving members have a shares and savings record. Pure investors NEVER get shares/savings!
    for (const member of members) {
      const cats = normalizeCategoryArray(member.category)
      const isSavingMember = cats.includes('Saving Member') || (member.sheetSource && member.sheetSource.includes('Year'))
      if (!isSavingMember) continue // Pure investors: do NOT create shares or savings

      let share = shares.find(s => s.memberId === member.id)`;

if (storeCode.includes(oldAutoCreateShares)) {
  storeCode = storeCode.replace(oldAutoCreateShares, newAutoCreateShares);
  console.log('✅ Protected pure investors from auto-creating shares and savings.');
}

// Replace importSmartExcel in useSaccoStore.js
const startMarker = '  importSmartExcel: async (workbookOrBuffer) => {';
const sIdx = storeCode.indexOf(startMarker);

const robustImportCode = `  restoreCleanDatabase: async () => {
    set({ loading: true })
    try {
      const { fetchAllSaccoFromSupabase } = await import('../services/supabaseSyncEngine')
      await fetchAllSaccoFromSupabase()
      await get().loadSaccoData()
      console.log('✅ Local database reset to clean cloud state!')
    } catch (e) {
      console.error('Reset error:', e)
    }
    set({ loading: false })
  },

  importSmartExcel: async (workbookOrBuffer, targetMode = 'auto') => {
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

    const getOrCreateSavingMember = (rawName, defaultSource = 'Financial Year 1') => {
      const cName = cleanName(rawName)
      const key = getSortedWords(cName)
      if (!key) return null

      if (memberMap.has(key)) {
        const existing = memberMap.get(key)
        const currentCats = normalizeCategoryArray(existing.category)
        if (!currentCats.includes('Saving Member')) {
          existing.category = [...currentCats, 'Saving Member']
        }
        return existing
      }

      const newId = crypto.randomUUID()
      const newMem = {
        id: newId,
        name: cName,
        phone: '',
        nin: '',
        category: ['Saving Member'],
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
        headerIdx = rawRows.length > 2 ? 1 : 0
      }

      const headers = (rawRows[headerIdx] || []).map(h => String(h).trim().toUpperCase())
      const sNameUpper = sheetName.toUpperCase()

      // Determine what to parse based on targetMode and sheet contents
      let shouldParseYear1 = false
      let shouldParseYear2 = false
      let shouldParseInvestors = false

      if (targetMode === 'year1') {
        shouldParseYear1 = true
      } else if (targetMode === 'year2') {
        shouldParseYear2 = true
      } else if (targetMode === 'investors') {
        shouldParseInvestors = true
      } else {
        // 'auto' mode — STRICT, MUTUALLY EXCLUSIVE rules
        if (sNameUpper.includes('INVEST') || (headers.includes('PROGRAM') && (headers.includes('STATUS') || headers.includes('BALANCE')) && !headers.includes('JAN'))) {
          shouldParseInvestors = true
        } else if (sNameUpper.includes('YEAR 1') || sNameUpper.includes('YEAR1') || headers.some(h => h.includes('CORRECT BALANCE'))) {
          shouldParseYear1 = true
        } else if (sNameUpper.includes('YEAR 2') || sNameUpper.includes('YEAR2') || sNameUpper.includes('YRS TWO') || (headers.includes('JAN') && !headers.some(h => h.includes('CORRECT BALANCE')))) {
          shouldParseYear2 = true
        } else {
          // Unrecognized sheet: SKIP to avoid mixing data!
          continue
        }
      }

      let nameCol = headers.findIndex(h => h === 'NAMES' || h === 'NAME' || h === 'MEMBER NAME' || h === 'FULL NAME')
      if (nameCol === -1) nameCol = headers.findIndex(h => h.includes('MEMBER') || h.includes('NAME'))
      if (nameCol === -1) nameCol = 1

      if (shouldParseInvestors) {
        // --- PARSE INVESTMENT CLUB ---
        let progCol = headers.findIndex(h => h.includes('PROGRAM') || h.includes('TARGET') || h.includes('AMOUNT'))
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
          const cName = cleanName(rawName)
          const key = getSortedWords(cName)
          if (!key) continue

          const isNewFarmer = rawUpper.includes('FARM') || rawUpper.includes('COW') || rawUpper.includes('HEIFER') || String(row[progCol] || '').toUpperCase().includes('FARM')
          const investorType = isNewFarmer ? 'New Farmer' : 'Money Maker'

          // Pure investor: NEVER auto-add 50K admin fee or SACCO shares/savings
          let member = memberMap.get(key)
          if (member) {
            const currentCats = normalizeCategoryArray(member.category).filter(c => c !== 'Investor')
            if (!currentCats.includes(investorType)) currentCats.push(investorType)
            member.category = currentCats
            membersToPutMap.set(member.id, member)
          } else {
            const newId = crypto.randomUUID()
            member = {
              id: newId,
              name: cName,
              phone: '',
              nin: '',
              category: [investorType],
              photo: '',
              correctBalance: 0,
              jan: 0, feb: 0, mar: 0, apr: 0, may: 0, jun: 0,
              jul: 0, aug: 0, sep: 0, oct: 0, nov: 0, dec: 0,
              total: 0,
              shares: 0,
              admin: 0, // Zero admin fee
              savings: 0, // Zero savings
              mandatory: 0,
              withdrawable: 0,
              requested: 0,
              difference: 0,
              noOfShares: 0,
              sheetSource: 'INVESTMENT PHASE',
              createdAt: now
            }
            memberMap.set(key, member)
            membersToPutMap.set(newId, member)
          }

          const rawProg = parseAmount(row[progCol])
          const paid = parseAmount(row[paidCol])
          
          // Target: 8M, 16M, or 4M (paired half share)
          let program = rawProg
          if (!program || program === 0) {
            if (paid > 8000000) program = 16000000
            else if (paid === 4000000 && (rawUpper.includes('&') || rawUpper.includes('PAIR') || rawUpper.includes('HALF'))) program = 4000000
            else program = 8000000
          }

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
            moneyMakerAmount: investorType === 'Money Maker' ? Math.round((program / 8000000) * 350000) : 0,
            cowsPerYear: investorType === 'New Farmer' ? Math.round(program / 8000000) : 0,
            createdAt: now
          })
          investorCount++
        }
      } else if (shouldParseYear1) {
        // --- PARSE FINANCIAL YEAR 1 ---
        const findCol = (kw) => headers.findIndex(h => h.includes(kw))
        let balCol = findCol('CORRECT BALANCE')
        let janCol = findCol('JAN'); let febCol = findCol('FEB'); let marCol = findCol('MAR')
        let aprCol = findCol('APR'); let mayCol = findCol('MAY'); let junCol = findCol('JUN')
        let julCol = findCol('JUL'); let augCol = findCol('AUG'); let sepCol = findCol('SEP')
        let octCol = findCol('OCT'); let novCol = findCol('NOV'); let decCol = findCol('DEC')
        let totalCol = findCol('TOTAL'); let sharesCol = findCol('SHARES'); let adminCol = findCol('ADMIN')
        let savingsCol = findCol('SAVINGS'); let mandCol = findCol('MANDATORY'); let withCol = findCol('WITHDRAW')
        let reqCol = findCol('REQUEST'); let diffCol = findCol('DIFFERENCE'); let noSharesCol = findCol('NO OF SHARE')

        if (balCol === -1) balCol = 2
        if (janCol === -1) janCol = 3; if (febCol === -1) febCol = 4; if (marCol === -1) marCol = 5
        if (aprCol === -1) aprCol = 6; if (mayCol === -1) mayCol = 7; if (junCol === -1) junCol = 8
        if (julCol === -1) julCol = 9; if (augCol === -1) augCol = 10; if (sepCol === -1) sepCol = 11
        if (octCol === -1) octCol = 12; if (novCol === -1) novCol = 13; if (decCol === -1) decCol = 14
        if (totalCol === -1) totalCol = 15; if (sharesCol === -1) sharesCol = 16; if (adminCol === -1) adminCol = 17
        if (savingsCol === -1) savingsCol = 18; if (mandCol === -1) mandCol = 19; if (withCol === -1) withCol = 20
        if (reqCol === -1) reqCol = 21; if (diffCol === -1) diffCol = 22; if (noSharesCol === -1) noSharesCol = 23

        for (let r = headerIdx + 1; r < rawRows.length; r++) {
          const row = rawRows[r]
          if (!row) continue
          const rawName = String(row[nameCol] || '').trim()
          if (!rawName || rawName.toUpperCase() === 'TOTALS' || rawName.toUpperCase() === 'TOTAL') continue
          const member = getOrCreateSavingMember(rawName, 'Financial Year 1')
          if (!member) continue

          const correctBalance = parseAmount(row[balCol])
          const jan = parseAmount(row[janCol]); const feb = parseAmount(row[febCol]); const mar = parseAmount(row[marCol])
          const apr = parseAmount(row[aprCol]); const may = parseAmount(row[mayCol]); const jun = parseAmount(row[junCol])
          const jul = parseAmount(row[julCol]); const aug = parseAmount(row[augCol]); const sep = parseAmount(row[sepCol])
          const oct = parseAmount(row[octCol]); const nov = parseAmount(row[novCol]); const dec = parseAmount(row[decCol])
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
      } else if (shouldParseYear2) {
        // --- PARSE FINANCIAL YEAR 2 ---
        const findCol = (kw) => headers.findIndex(h => h.includes(kw))
        let janCol = findCol('JAN'); let febCol = findCol('FEB'); let marCol = findCol('MAR')
        let aprCol = findCol('APR'); let mayCol = findCol('MAY'); let junCol = findCol('JUN')
        let julCol = findCol('JUL'); let augCol = findCol('AUG'); let sepCol = findCol('SEP')
        let octCol = findCol('OCT'); let novCol = findCol('NOV'); let decCol = findCol('DEC')
        let totalCol = findCol('TOTAL'); let sharesCol = findCol('SHARES'); let adminCol = findCol('ADMIN')
        let savingsCol = findCol('SAVINGS'); let mandCol = findCol('MANDATORY'); let withCol = findCol('WITHDRAW')
        let diffCol = findCol('DIFFERENCE'); let reqCol = findCol('REQUEST'); let noSharesCol = findCol('NO OF SHARE')

        if (janCol === -1) janCol = 2; if (febCol === -1) febCol = 3; if (marCol === -1) marCol = 4
        if (aprCol === -1) aprCol = 5; if (mayCol === -1) mayCol = 6; if (junCol === -1) junCol = 7
        if (julCol === -1) julCol = 8; if (augCol === -1) augCol = 9; if (sepCol === -1) sepCol = 10
        if (octCol === -1) octCol = 11; if (novCol === -1) novCol = 12; if (decCol === -1) decCol = 13
        if (totalCol === -1) totalCol = 14; if (sharesCol === -1) sharesCol = 15; if (adminCol === -1) adminCol = 16
        if (savingsCol === -1) savingsCol = 17; if (mandCol === -1) mandCol = 18; if (withCol === -1) withCol = 19
        if (diffCol === -1) diffCol = 20; if (reqCol === -1) reqCol = 21; if (noSharesCol === -1) noSharesCol = 22

        for (let r = headerIdx + 1; r < rawRows.length; r++) {
          const row = rawRows[r]
          if (!row) continue
          const rawName = String(row[nameCol] || '').trim()
          if (!rawName || rawName.toUpperCase() === 'TOTALS' || rawName.toUpperCase() === 'TOTAL') continue
          const member = getOrCreateSavingMember(rawName, 'Financial Year 2')
          if (!member) continue

          const jan = parseAmount(row[janCol]); const feb = parseAmount(row[febCol]); const mar = parseAmount(row[marCol])
          const apr = parseAmount(row[aprCol]); const may = parseAmount(row[mayCol]); const jun = parseAmount(row[junCol])
          const jul = parseAmount(row[julCol]); const aug = parseAmount(row[augCol]); const sep = parseAmount(row[sepCol])
          const oct = parseAmount(row[octCol]); const nov = parseAmount(row[novCol]); const dec = parseAmount(row[decCol])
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
      investorCount,
      targetMode
    }
  }`;

if (sIdx !== -1) {
  storeCode = storeCode.slice(0, sIdx) + robustImportCode + '\n}))';
  fs.writeFileSync('src/store/useSaccoStore.js', storeCode, 'utf8');
  console.log('✅ Updated useSaccoStore.js with multi-mode importSmartExcel and restoreCleanDatabase!');
}

// 3. Update src/pages/Sacco/index.jsx
let saccoCode = fs.readFileSync('src/pages/Sacco/index.jsx', 'utf8');

// Replace handleUniversalImport with mode-based handler
const oldImportFunc = `  // ─── Smart Excel Import Handler ─────────────────────────────────────────────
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

const newImportFunc = `  // ─── Smart Excel Import Handler with Strict Per-Tab Modes ─────────────────
  const handleImportWithMode = (e, mode = 'auto') => {
    const file = e.target.files[0]
    if (!file) return

    const modeLabels = {
      year1: 'Financial Year 1',
      year2: 'Financial Year 2',
      investors: 'Investment Club',
      auto: 'Universal Workbook'
    }

    setImportModal({
      isOpen: true,
      loading: true,
      fileName: file.name,
      step: \`Reading \${modeLabels[mode] || ''} Excel file...\`,
      result: null,
      error: null,
      mode
    })

    const reader = new FileReader()
    reader.onload = async (evt) => {
      try {
        setImportModal(prev => ({ ...prev, step: \`Processing \${modeLabels[mode] || ''} records strictly...\` }))
        await new Promise(r => setTimeout(r, 60))
        const res = await importSmartExcel(evt.target.result, mode)
        setImportModal({
          isOpen: true,
          loading: false,
          fileName: file.name,
          step: 'Import complete!',
          result: res,
          error: null,
          mode
        })
      } catch (err) {
        console.error('Import error:', err)
        setImportModal({
          isOpen: true,
          loading: false,
          fileName: file.name,
          step: 'Error importing file',
          result: null,
          error: err.message || 'Failed to parse Excel file',
          mode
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
        error: 'Could not read file from disk',
        mode
      })
      e.target.value = null
    }
    reader.readAsArrayBuffer(file)
  }

  const handleUniversalImport = (e) => handleImportWithMode(e, 'auto')`;

if (saccoCode.includes('// ─── Smart Excel Import Handler')) {
  saccoCode = saccoCode.replace(oldImportFunc, newImportFunc);
}

// Update file inputs to use mode-based calls
saccoCode = saccoCode.replace(
  '<input type="file" ref={year1ExcelRef} onChange={handleUniversalImport} accept=".xlsx,.xls,.csv" className="hidden" />',
  '<input type="file" ref={year1ExcelRef} onChange={e => handleImportWithMode(e, \'year1\')} accept=".xlsx,.xls,.csv" className="hidden" />'
);
saccoCode = saccoCode.replace(
  '<input type="file" ref={year2ExcelRef} onChange={handleUniversalImport} accept=".xlsx,.xls,.csv" className="hidden" />',
  '<input type="file" ref={year2ExcelRef} onChange={e => handleImportWithMode(e, \'year2\')} accept=".xlsx,.xls,.csv" className="hidden" />'
);
saccoCode = saccoCode.replace(
  '<input type="file" ref={investorExcelRef} onChange={handleUniversalImport} accept=".xlsx,.xls,.csv" className="hidden" />',
  '<input type="file" ref={investorExcelRef} onChange={e => handleImportWithMode(e, \'investors\')} accept=".xlsx,.xls,.csv" className="hidden" />'
);

// Destructure restoreCleanDatabase from useSaccoStore
if (!saccoCode.includes('restoreCleanDatabase,')) {
  saccoCode = saccoCode.replace('importSmartExcel,', 'importSmartExcel,\n    restoreCleanDatabase,');
}

// Add "Reset / Restore Cloud Data" button next to "Import / Update Excel" in top banner
const oldHeaderButtons = `          <button 
            onClick={() => universalExcelRef.current?.click()} 
            className="btn-secondary text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5 py-1.5 px-3 text-xs"
            title="Import a Financial Year 1, Year 2, or Investment Excel file to merge/update data"
          >
            <Upload size={14} /> Import / Update Excel
          </button>`;

const newHeaderButtons = `          <button 
            onClick={() => universalExcelRef.current?.click()} 
            className="btn-secondary text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5 py-1.5 px-3 text-xs"
            title="Import a multi-sheet Excel workbook to auto-merge data"
          >
            <Upload size={14} /> Universal Excel
          </button>
          <button 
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

if (saccoCode.includes(oldHeaderButtons)) {
  saccoCode = saccoCode.replace(oldHeaderButtons, newHeaderButtons);
}

fs.writeFileSync('src/pages/Sacco/index.jsx', saccoCode, 'utf8');
console.log('✅ Updated src/pages/Sacco/index.jsx with per-tab import bindings and sync button!');

