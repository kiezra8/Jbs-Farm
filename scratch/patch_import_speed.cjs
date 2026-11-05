const fs = require('fs');
let code = fs.readFileSync('src/store/useSaccoStore.js', 'utf8');

// Replace the entire importSmartExcel implementation with the ultra-fast, robust version
const startMarker = '  importSmartExcel: async (workbookOrBuffer) => {';
const sIdx = code.indexOf(startMarker);

if (sIdx !== -1) {
  // Find matching closing of importSmartExcel before the final export/closing
  const endMarker = '\n}))';
  const eIdx = code.lastIndexOf(endMarker);

  const newImportCode = `  importSmartExcel: async (workbookOrBuffer) => {
    set({ loading: true })
    const now = new Date().toISOString()
    const XLSX = await import('xlsx')
    let wb = workbookOrBuffer
    if (workbookOrBuffer instanceof ArrayBuffer || typeof workbookOrBuffer === 'string' || (workbookOrBuffer && workbookOrBuffer.byteLength)) {
      wb = XLSX.read(workbookOrBuffer, { type: typeof workbookOrBuffer === 'string' ? 'binary' : 'array' })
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

    const membersToPut = []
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
      membersToPut.push(newMem)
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
      if (headerIdx === -1) continue

      const headers = rawRows[headerIdx].map(h => String(h).trim().toUpperCase())
      const isInvestment = headers.includes('PROGRAM') || headers.includes('PAID') || sheetName.toUpperCase().includes('INVEST') || headers.some(h => h.includes('PROGRAM') || h.includes('PAID'))
      const isYear1 = headers.some(h => h.includes('CORRECT BALANCE')) || String(rawRows[0]?.[1] || '').toUpperCase().includes('FULLY PAID') || sheetName.toUpperCase().includes('YEAR 1') || sheetName.toUpperCase().includes('YEAR1')
      const isYear2 = !isInvestment && !isYear1

      const nameCol = headers.findIndex(h => h === 'NAMES' || h === 'NAME' || h.includes('MEMBER') || h.includes('NAME'))
      if (nameCol === -1) continue

      if (isInvestment) {
        const progCol = headers.findIndex(h => h.includes('PROGRAM') || h.includes('AMOUNT'))
        const paidCol = headers.findIndex(h => h.includes('PAID') || h.includes('INVEST'))
        const balCol = headers.findIndex(h => h.includes('BALANCE'))
        const statusCol = headers.findIndex(h => h.includes('STATUS'))

        for (let r = headerIdx + 1; r < rawRows.length; r++) {
          const row = rawRows[r]
          if (!row) continue
          const rawName = String(row[nameCol] || '').trim()
          if (!rawName || rawName.toUpperCase() === 'TOTALS' || rawName.toUpperCase() === 'TOTAL') continue
          const rawUpper = rawName.toUpperCase()
          const isNewFarmer = rawUpper.includes('FARM') || rawUpper.includes('COW') || rawUpper.includes('HEIFER')
          const investorType = isNewFarmer ? 'New Farmer' : 'Money Maker'

          const member = getOrCreateMember(rawName, ['Saving Member', investorType], 'INVESTMENT PHASE')
          if (!member) continue

          let cats = normalizeCategoryArray(member.category).filter(c => c !== 'Investor')
          if (!cats.includes(investorType)) cats.push(investorType)
          member.category = cats
          membersToPut.push(member)

          const program = Number(row[progCol]) || 8000000
          const paid = Number(row[paidCol]) || 0
          const balance = Number(row[balCol]) || Math.max(0, program - paid)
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
        const balCol = findCol('CORRECT BALANCE')
        const janCol = findCol('JAN')
        const febCol = findCol('FEB')
        const marCol = findCol('MAR')
        const aprCol = findCol('APR')
        const mayCol = findCol('MAY')
        const junCol = findCol('JUN')
        const julCol = findCol('JUL')
        const augCol = findCol('AUG')
        const sepCol = findCol('SEP')
        const octCol = findCol('OCT')
        const novCol = findCol('NOV')
        const decCol = findCol('DEC')
        const totalCol = findCol('TOTAL')
        const sharesCol = findCol('SHARES')
        const adminCol = findCol('ADMIN')
        const savingsCol = findCol('SAVINGS')
        const mandCol = findCol('MANDATORY')
        const withCol = findCol('WITHDRAW')
        const reqCol = findCol('REQUEST')
        const diffCol = findCol('DIFFERENCE')
        const noSharesCol = findCol('NO OF SHARE')

        for (let r = headerIdx + 1; r < rawRows.length; r++) {
          const row = rawRows[r]
          if (!row) continue
          const rawName = String(row[nameCol] || '').trim()
          if (!rawName || rawName.toUpperCase() === 'TOTALS' || rawName.toUpperCase() === 'TOTAL') continue
          const member = getOrCreateMember(rawName, ['Saving Member'], 'Financial Year 1')
          if (!member) continue

          const correctBalance = Number(row[balCol]) || 0
          const jan = Number(row[janCol]) || 0
          const feb = Number(row[febCol]) || 0
          const mar = Number(row[marCol]) || 0
          const apr = Number(row[aprCol]) || 0
          const may = Number(row[mayCol]) || 0
          const jun = Number(row[junCol]) || 0
          const jul = Number(row[julCol]) || 0
          const aug = Number(row[augCol]) || 0
          const sep = Number(row[sepCol]) || 0
          const oct = Number(row[octCol]) || 0
          const nov = Number(row[novCol]) || 0
          const dec = Number(row[decCol]) || 0
          const total = Number(row[totalCol]) || (correctBalance + jan + feb + mar + apr + may + jun + jul + aug + sep + oct + nov + dec)
          const sharesAmt = Number(row[sharesCol]) || 0
          const admin = Number(row[adminCol]) || 50000
          const savings = Number(row[savingsCol]) || 0
          const withdrawable = Number(row[withCol]) || 0
          const mandatory = Number(row[mandCol]) || Math.max(0, savings - withdrawable)
          const requested = Number(row[reqCol]) || 0
          const difference = Number(row[diffCol]) || (total - (sharesAmt + admin + savings))
          const noOfShares = Number(row[noSharesCol]) || Math.max(1, Math.floor(sharesAmt / 100000))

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
          membersToPut.push(member)

          yearlyToPut.push({ id: crypto.randomUUID(), memberId: member.id, year: '2026', jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec, total, createdAt: now })
          year1Count++
        }
      } else {
        // Year 2
        const findCol = (kw) => headers.findIndex(h => h.includes(kw))
        const janCol = findCol('JAN')
        const febCol = findCol('FEB')
        const marCol = findCol('MAR')
        const aprCol = findCol('APR')
        const mayCol = findCol('MAY')
        const junCol = findCol('JUN')
        const julCol = findCol('JUL')
        const augCol = findCol('AUG')
        const sepCol = findCol('SEP')
        const octCol = findCol('OCT')
        const novCol = findCol('NOV')
        const decCol = findCol('DEC')
        const totalCol = findCol('TOTAL')
        const sharesCol = findCol('SHARES')
        const adminCol = findCol('ADMIN')
        const savingsCol = findCol('SAVINGS')
        const mandCol = findCol('MANDATORY')
        const withCol = findCol('WITHDRAW')
        const diffCol = findCol('DIFFERENCE')
        const reqCol = findCol('REQUEST')
        const noSharesCol = findCol('NO OF SHARE')

        for (let r = headerIdx + 1; r < rawRows.length; r++) {
          const row = rawRows[r]
          if (!row) continue
          const rawName = String(row[nameCol] || '').trim()
          if (!rawName || rawName.toUpperCase() === 'TOTALS' || rawName.toUpperCase() === 'TOTAL') continue
          const member = getOrCreateMember(rawName, ['Saving Member'], 'Financial Year 2')
          if (!member) continue

          const jan = Number(row[janCol]) || 0
          const feb = Number(row[febCol]) || 0
          const mar = Number(row[marCol]) || 0
          const apr = Number(row[aprCol]) || 0
          const may = Number(row[mayCol]) || 0
          const jun = Number(row[junCol]) || 0
          const jul = Number(row[julCol]) || 0
          const aug = Number(row[augCol]) || 0
          const sep = Number(row[sepCol]) || 0
          const oct = Number(row[octCol]) || 0
          const nov = Number(row[novCol]) || 0
          const dec = Number(row[decCol]) || 0
          const total = Number(row[totalCol]) || (jan + feb + mar + apr + may + jun + jul + aug + sep + oct + nov + dec)
          const sharesAmt = Number(row[sharesCol]) || 0
          const admin = Number(row[adminCol]) || 50000
          const savings = Number(row[savingsCol]) || 0
          const withdrawable = Number(row[withCol]) || 0
          const mandatory = Number(row[mandCol]) || Math.max(0, savings - withdrawable)
          const difference = Number(row[diffCol]) || (total - (sharesAmt + admin + savings))
          const requested = Number(row[reqCol]) || 0
          const noOfShares = Number(row[noSharesCol]) || Math.max(1, Math.floor(sharesAmt / 100000))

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
          membersToPut.push(member)

          yearlyToPut.push({ id: crypto.randomUUID(), memberId: member.id, year: '2026-2027', jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec, total, createdAt: now })
          year2Count++
        }
      }
    }

    // 1. Fast local database write (takes ~20ms)
    if (membersToPut.length > 0) {
      await db.saccoMembers.bulkPut(membersToPut)
      if (sharesToPut.length > 0) await db.saccoShares.bulkPut(sharesToPut)
      if (savingsToPut.length > 0) await db.saccoSavings.bulkPut(savingsToPut)
      if (yearlyToPut.length > 0) await db.saccoYearlySavings.bulkPut(yearlyToPut)
    }
    if (investorsToPut.length > 0) {
      await db.saccoInvestors.bulkPut(investorsToPut)
    }

    // 2. Immediately refresh UI so user sees data in milliseconds
    await get().loadSaccoData()
    set({ loading: false })

    // 3. Fast non-blocking cloud push for ONLY the imported records
    (async () => {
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
        console.log('✅ Fast background Supabase push complete')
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

  code = code.slice(0, sIdx) + newImportCode + '\n}))';
  fs.writeFileSync('src/store/useSaccoStore.js', code, 'utf8');
  console.log('✅ Updated importSmartExcel to be lightning fast and non-blocking!');
} else {
  console.log('⚠️ Could not locate start marker in useSaccoStore.js');
}

