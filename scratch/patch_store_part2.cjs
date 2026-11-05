const fs = require('fs');
let code = fs.readFileSync('src/store/useSaccoStore.js', 'utf8');

// Section to replace: from addInvestorRecord down to end of importSmartExcel
const targetStart = `  addInvestorRecord: async (data) => {`;
const targetEnd = `    return {
      success: true,
      totalImported: newMembers.length + newInvestors.length,
      year1Count,
      year2Count,
      investorCount
    }
  }`;

const replacement = `  addInvestorRecord: async (data) => {
    const now = new Date().toISOString()
    const id = crypto.randomUUID()
    const name = cleanName(data.name || 'New Investor')
    const programAmt = Number(data.programAmount || data.program) || 8000000
    const paidAmt = Number(data.investmentAmount || data.paid) || 0
    const balanceAmt = Number(data.balance !== undefined ? data.balance : Math.max(0, programAmt - paidAmt))
    const statusVal = String(data.status || (balanceAmt === 0 && paidAmt > 0 ? 'CLEARED' : 'PENDING')).trim()
    const isCleared = (balanceAmt === 0 && paidAmt > 0) || statusVal.toUpperCase() === 'CLEARED'
    const investorType = data.investorType === 'New Farmer' ? 'New Farmer' : 'Money Maker'
    const isNewFarmer = investorType === 'New Farmer'
    const cowsPerYear = isNewFarmer ? (Math.round(programAmt / 8000000) || 1) : 0
    const moneyMakerAmount = isNewFarmer ? 0 : Math.round((programAmt / 8000000) * 350000)

    let member = get().members.find(m => cleanName(m.name).toLowerCase() === name.toLowerCase())
    let memberId = member ? member.id : crypto.randomUUID()

    if (!member) {
      const newMem = {
        id: memberId,
        name,
        phone: '',
        nin: '',
        category: ['Saving Member', 'Investor', investorType],
        photo: '',
        correctBalance: 0,
        jan: 0, feb: 0, mar: 0, apr: 0, may: 0, jun: 0, jul: 0, aug: 0, sep: 0, oct: 0, nov: 0, dec: 0,
        total: paidAmt,
        shares: 0,
        admin: 50000,
        savings: 0,
        mandatory: 0,
        withdrawable: 0,
        requested: 0,
        difference: 0,
        noOfShares: 1,
        sheetSource: 'INVESTMENT PHASE',
        createdAt: now
      }
      await db.saccoMembers.add(newMem)
      pushRecordToSupabase('saccoMembers', newMem)
      await db.saccoShares.add({ id: crypto.randomUUID(), memberId, shareCount: 1, createdAt: now })
      await db.saccoSavings.add({ id: crypto.randomUUID(), memberId, savingAmount: 0, updatedAt: now })
    } else {
      let cats = normalizeCategoryArray(member.category)
      if (!cats.includes('Investor')) cats.push('Investor')
      if (!cats.includes(investorType)) cats.push(investorType)
      await db.saccoMembers.update(member.id, { category: cats })
      pushRecordToSupabase('saccoMembers', { ...member, category: cats })
    }

    const invRecord = {
      id,
      memberId,
      name,
      category: investorType,
      investorType,
      investmentPhase: data.investmentPhase || 'Phase 1 & 2',
      marketingStrategy: false,
      investmentAmount: paidAmt,
      programAmount: programAmt,
      balance: balanceAmt,
      status: isCleared ? 'CLEARED' : 'PENDING',
      moneyMakerAmount,
      cowsPerYear,
      createdAt: now
    }

    await db.saccoInvestors.add(invRecord)
    pushRecordToSupabase('saccoInvestors', invRecord)
    await get().loadSaccoData()
    return invRecord
  },

  updateInvestorRecord: async (id, data) => {
    const existing = await db.saccoInvestors.get(id)
    if (!existing) return
    const name = data.name ? cleanName(data.name) : existing.name
    const programAmt = data.programAmount !== undefined ? Number(data.programAmount) : (data.program !== undefined ? Number(data.program) : existing.programAmount)
    const paidAmt = data.investmentAmount !== undefined ? Number(data.investmentAmount) : (data.paid !== undefined ? Number(data.paid) : existing.investmentAmount)
    const balanceAmt = data.balance !== undefined ? Number(data.balance) : Math.max(0, programAmt - paidAmt)
    const statusVal = String(data.status || (balanceAmt === 0 && paidAmt > 0 ? 'CLEARED' : 'PENDING')).trim()
    const isCleared = (balanceAmt === 0 && paidAmt > 0) || statusVal.toUpperCase() === 'CLEARED'
    const investorType = data.investorType || existing.investorType || 'Money Maker'
    const isNewFarmer = investorType === 'New Farmer'
    const cowsPerYear = isNewFarmer ? (Math.round(programAmt / 8000000) || 1) : 0
    const moneyMakerAmount = isNewFarmer ? 0 : Math.round((programAmt / 8000000) * 350000)

    const updated = {
      ...existing,
      ...data,
      name,
      investorType,
      category: investorType,
      programAmount: programAmt,
      investmentAmount: paidAmt,
      balance: balanceAmt,
      status: isCleared ? 'CLEARED' : 'PENDING',
      moneyMakerAmount,
      cowsPerYear
    }

    await db.saccoInvestors.update(id, updated)
    pushRecordToSupabase('saccoInvestors', updated)

    if (existing.memberId) {
      const member = await db.saccoMembers.get(existing.memberId)
      if (member) {
        let cats = normalizeCategoryArray(member.category).filter(c => c !== 'Money Maker' && c !== 'New Farmer')
        cats.push(investorType)
        if (!cats.includes('Investor')) cats.push('Investor')
        await db.saccoMembers.update(member.id, { name, category: cats })
        pushRecordToSupabase('saccoMembers', { ...member, name, category: cats })
      }
    }

    await get().loadSaccoData()
    return updated
  },

  toggleInvestorType: async (id) => {
    const existing = await db.saccoInvestors.get(id)
    if (!existing) return
    const newType = existing.investorType === 'New Farmer' ? 'Money Maker' : 'New Farmer'
    const programAmt = Number(existing.programAmount) || 8000000
    const isNewFarmer = newType === 'New Farmer'
    const cowsPerYear = isNewFarmer ? (Math.round(programAmt / 8000000) || 1) : 0
    const moneyMakerAmount = isNewFarmer ? 0 : Math.round((programAmt / 8000000) * 350000)

    const updated = {
      ...existing,
      investorType: newType,
      category: newType,
      moneyMakerAmount,
      cowsPerYear
    }
    await db.saccoInvestors.update(id, updated)
    pushRecordToSupabase('saccoInvestors', updated)

    if (existing.memberId) {
      const member = await db.saccoMembers.get(existing.memberId)
      if (member) {
        let cats = normalizeCategoryArray(member.category).filter(c => c !== 'Money Maker' && c !== 'New Farmer')
        cats.push(newType)
        if (!cats.includes('Investor')) cats.push('Investor')
        await db.saccoMembers.update(member.id, { category: cats })
        pushRecordToSupabase('saccoMembers', { ...member, category: cats })
      }
    }

    await get().loadSaccoData()
    return updated
  },

  deleteInvestorRecord: async (id) => {
    await db.saccoInvestors.delete(id)
    removeRecordFromSupabase('saccoInvestors', id)
    await get().loadSaccoData()
  },

  importSmartExcel: async (workbookOrBuffer) => {
    set({ loading: true })
    const now = new Date().toISOString()
    const XLSX = await import('xlsx')
    let wb = workbookOrBuffer
    if (workbookOrBuffer instanceof ArrayBuffer || typeof workbookOrBuffer === 'string') {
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
      const rawRows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' })
      if (!rawRows || rawRows.length === 0) continue

      let headerIdx = -1
      for (let r = 0; r < Math.min(10, rawRows.length); r++) {
        if (rawRows[r].some(c => {
          const s = String(c).trim().toUpperCase()
          return s === 'NAMES' || s === 'NAME'
        })) {
          headerIdx = r
          break
        }
      }
      if (headerIdx === -1) continue

      const headers = rawRows[headerIdx].map(h => String(h).trim().toUpperCase())
      const isInvestment = headers.includes('PROGRAM') || headers.includes('PAID') || sheetName.toUpperCase().includes('INVEST')
      const isYear1 = headers.some(h => h.includes('CORRECT BALANCE')) || String(rawRows[0]?.[1] || '').toUpperCase().includes('FULLY PAID') || sheetName.toUpperCase().includes('YEAR 1')
      const isYear2 = !isInvestment && !isYear1

      const nameCol = headers.findIndex(h => h === 'NAMES' || h === 'NAME')
      if (nameCol === -1) continue

      if (isInvestment) {
        const progCol = headers.findIndex(h => h.includes('PROGRAM') || h.includes('AMOUNT'))
        const paidCol = headers.findIndex(h => h.includes('PAID') || h.includes('INVEST'))
        const balCol = headers.findIndex(h => h.includes('BALANCE'))
        const statusCol = headers.findIndex(h => h.includes('STATUS'))

        for (let r = headerIdx + 1; r < rawRows.length; r++) {
          const row = rawRows[r]
          const rawName = String(row[nameCol] || '').trim()
          if (!rawName || rawName.toUpperCase() === 'TOTALS' || rawName.toUpperCase() === 'TOTAL') continue
          const rawUpper = rawName.toUpperCase()
          const isNewFarmer = rawUpper.includes('FARM') || rawUpper.includes('COW') || rawUpper.includes('HEIFER')
          const investorType = isNewFarmer ? 'New Farmer' : 'Money Maker'

          const member = getOrCreateMember(rawName, ['Saving Member', 'Investor', investorType], 'INVESTMENT PHASE')
          if (!member) continue

          let cats = normalizeCategoryArray(member.category)
          if (!cats.includes('Investor')) cats.push('Investor')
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
            moneyMakerAmount: isNewFarmer ? 0 : Math.round((program / 8000000) * 350000),
            cowsPerYear: isNewFarmer ? (Math.round(program / 8000000) || 1) : 0,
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

    if (membersToPut.length > 0) {
      await db.saccoMembers.bulkPut(membersToPut)
      if (sharesToPut.length > 0) await db.saccoShares.bulkPut(sharesToPut)
      if (savingsToPut.length > 0) await db.saccoSavings.bulkPut(savingsToPut)
      if (yearlyToPut.length > 0) await db.saccoYearlySavings.bulkPut(yearlyToPut)
    }
    if (investorsToPut.length > 0) {
      await db.saccoInvestors.bulkPut(investorsToPut)
    }

    try {
      const { forceUploadSaccoToSupabase } = await import('../services/supabaseSyncEngine')
      await forceUploadSaccoToSupabase()
    } catch (e) {
      console.warn('Auto cloud push failed:', e)
    }

    await get().loadSaccoData()
    set({ loading: false })
    return {
      success: true,
      totalImported: membersToPut.length + investorsToPut.length,
      year1Count,
      year2Count,
      investorCount
    }
  }`;

code = code.replace(/\r\n/g, '\n');
const normTargetStart = targetStart.replace(/\r\n/g, '\n');
const normTargetEnd = targetEnd.replace(/\r\n/g, '\n');

const sIdx = code.indexOf(normTargetStart);
const eIdx = code.indexOf(normTargetEnd);

if (sIdx !== -1 && eIdx !== -1) {
  const fullTarget = code.slice(sIdx, eIdx + normTargetEnd.length);
  code = code.replace(fullTarget, replacement.replace(/\r\n/g, '\n'));
  fs.writeFileSync('src/store/useSaccoStore.js', code, 'utf8');
  console.log('✅ Updated addInvestorRecord, toggleInvestorType, and importSmartExcel successfully!');
} else {
  console.log('⚠️ Could not locate target indices:', { sIdx, eIdx });
}

