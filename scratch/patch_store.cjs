const fs = require('fs');
let code = fs.readFileSync('src/store/useSaccoStore.js', 'utf8');

const lastBraceIndex = code.lastIndexOf('}))');
if (lastBraceIndex === -1) {
  console.error('Could not find closing }))');
  process.exit(1);
}

const methodsToAdd = `
  addYear1Member: async (data) => {
    const now = new Date().toISOString()
    const id = crypto.randomUUID()
    const correctBalance = Number(data.correctBalance) || 0
    const jan = Number(data.jan) || 0
    const feb = Number(data.feb) || 0
    const mar = Number(data.mar) || 0
    const apr = Number(data.apr) || 0
    const may = Number(data.may) || 0
    const jun = Number(data.jun) || 0
    const jul = Number(data.jul) || 0
    const aug = Number(data.aug) || 0
    const sep = Number(data.sep) || 0
    const oct = Number(data.oct) || 0
    const nov = Number(data.nov) || 0
    const dec = Number(data.dec) || 0
    const total = Number(data.total) || (correctBalance + jan + feb + mar + apr + may + jun + jul + aug + sep + oct + nov + dec)
    const sharesAmt = Number(data.shares) || 0
    const admin = Number(data.admin) || 50000
    const savings = Number(data.savings) || 0
    const withdrawable = Number(data.withdrawable) || 0
    const mandatory = Number(data.mandatory) || Math.max(0, savings - withdrawable)
    const requested = Number(data.requested) || 0
    const difference = Number(data.difference) || (total - (sharesAmt + admin + savings))
    const noOfShares = Number(data.noOfShares) || Math.max(1, Math.floor(sharesAmt / 100000))

    const memberRec = {
      id,
      name: cleanName(data.name || 'New Member'),
      phone: data.phone || '',
      nin: data.nin || '',
      category: ['Saving Member'],
      photo: data.photo || '',
      correctBalance,
      jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec,
      total,
      shares: sharesAmt,
      admin,
      savings,
      mandatory,
      withdrawable,
      requested,
      difference,
      noOfShares,
      sheetSource: 'Financial Year 1',
      createdAt: now
    }

    await db.saccoMembers.add(memberRec)
    pushRecordToSupabase('saccoMembers', memberRec)

    const shareRec = { id: crypto.randomUUID(), memberId: id, shareCount: noOfShares, createdAt: now }
    await db.saccoShares.add(shareRec)
    pushRecordToSupabase('saccoShares', shareRec)

    const savingRec = { id: crypto.randomUUID(), memberId: id, savingAmount: savings || total, updatedAt: now }
    await db.saccoSavings.add(savingRec)
    pushRecordToSupabase('saccoSavings', savingRec)

    const yearlyRec = {
      id: crypto.randomUUID(),
      memberId: id,
      year: '2026',
      jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec,
      total,
      createdAt: now
    }
    await db.saccoYearlySavings.add(yearlyRec)
    pushRecordToSupabase('saccoYearlySavings', yearlyRec)

    await get().loadSaccoData()
    return memberRec
  },

  updateYear1Member: async (id, data) => {
    const existing = await db.saccoMembers.get(id)
    if (!existing) return
    const correctBalance = data.correctBalance !== undefined ? Number(data.correctBalance) || 0 : existing.correctBalance
    const jan = data.jan !== undefined ? Number(data.jan) || 0 : existing.jan
    const feb = data.feb !== undefined ? Number(data.feb) || 0 : existing.feb
    const mar = data.mar !== undefined ? Number(data.mar) || 0 : existing.mar
    const apr = data.apr !== undefined ? Number(data.apr) || 0 : existing.apr
    const may = data.may !== undefined ? Number(data.may) || 0 : existing.may
    const jun = data.jun !== undefined ? Number(data.jun) || 0 : existing.jun
    const jul = data.jul !== undefined ? Number(data.jul) || 0 : existing.jul
    const aug = data.aug !== undefined ? Number(data.aug) || 0 : existing.aug
    const sep = data.sep !== undefined ? Number(data.sep) || 0 : existing.sep
    const oct = data.oct !== undefined ? Number(data.oct) || 0 : existing.oct
    const nov = data.nov !== undefined ? Number(data.nov) || 0 : existing.nov
    const dec = data.dec !== undefined ? Number(data.dec) || 0 : existing.dec
    const total = data.total !== undefined ? Number(data.total) || 0 : (correctBalance + jan + feb + mar + apr + may + jun + jul + aug + sep + oct + nov + dec)
    const sharesAmt = data.shares !== undefined ? Number(data.shares) || 0 : existing.shares
    const admin = data.admin !== undefined ? Number(data.admin) || 0 : existing.admin
    const savings = data.savings !== undefined ? Number(data.savings) || 0 : existing.savings
    const withdrawable = data.withdrawable !== undefined ? Number(data.withdrawable) || 0 : existing.withdrawable
    const mandatory = data.mandatory !== undefined ? Number(data.mandatory) || 0 : Math.max(0, savings - withdrawable)
    const requested = data.requested !== undefined ? Number(data.requested) || 0 : existing.requested
    const difference = data.difference !== undefined ? Number(data.difference) || 0 : (total - (sharesAmt + admin + savings))
    const noOfShares = data.noOfShares !== undefined ? Number(data.noOfShares) || 0 : Math.max(1, Math.floor(sharesAmt / 100000))

    const updated = {
      ...existing,
      ...data,
      name: data.name ? cleanName(data.name) : existing.name,
      correctBalance,
      jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec,
      total,
      shares: sharesAmt,
      admin,
      savings,
      mandatory,
      withdrawable,
      requested,
      difference,
      noOfShares,
      sheetSource: 'Financial Year 1'
    }

    await db.saccoMembers.update(id, updated)
    pushRecordToSupabase('saccoMembers', updated)

    const yearly = await db.saccoYearlySavings.where('memberId').equals(id).first()
    if (yearly) {
      const updatedYearly = { ...yearly, jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec, total }
      await db.saccoYearlySavings.update(yearly.id, updatedYearly)
      pushRecordToSupabase('saccoYearlySavings', updatedYearly)
    }

    await get().loadSaccoData()
    return updated
  },

  addYear2Member: async (data) => {
    const now = new Date().toISOString()
    const id = crypto.randomUUID()
    const jan = Number(data.jan) || 0
    const feb = Number(data.feb) || 0
    const mar = Number(data.mar) || 0
    const apr = Number(data.apr) || 0
    const may = Number(data.may) || 0
    const jun = Number(data.jun) || 0
    const jul = Number(data.jul) || 0
    const aug = Number(data.aug) || 0
    const sep = Number(data.sep) || 0
    const oct = Number(data.oct) || 0
    const nov = Number(data.nov) || 0
    const dec = Number(data.dec) || 0
    const total = Number(data.total) || (jan + feb + mar + apr + may + jun + jul + aug + sep + oct + nov + dec)
    const sharesAmt = Number(data.shares) || 0
    const admin = Number(data.admin) || 50000
    const savings = Number(data.savings) || 0
    const withdrawable = Number(data.withdrawable) || 0
    const mandatory = Number(data.mandatory) || Math.max(0, savings - withdrawable)
    const requested = Number(data.requested) || 0
    const difference = Number(data.difference) || (total - (sharesAmt + admin + savings))
    const noOfShares = Number(data.noOfShares) || Math.max(1, Math.floor(sharesAmt / 100000))

    const memberRec = {
      id,
      name: cleanName(data.name || 'New Member'),
      phone: data.phone || '',
      nin: data.nin || '',
      category: ['Saving Member'],
      photo: data.photo || '',
      correctBalance: 0,
      jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec,
      total,
      shares: sharesAmt,
      admin,
      savings,
      mandatory,
      withdrawable,
      requested,
      difference,
      noOfShares,
      sheetSource: 'Financial Year 2',
      createdAt: now
    }

    await db.saccoMembers.add(memberRec)
    pushRecordToSupabase('saccoMembers', memberRec)

    const shareRec = { id: crypto.randomUUID(), memberId: id, shareCount: noOfShares, createdAt: now }
    await db.saccoShares.add(shareRec)
    pushRecordToSupabase('saccoShares', shareRec)

    const savingRec = { id: crypto.randomUUID(), memberId: id, savingAmount: savings || total, updatedAt: now }
    await db.saccoSavings.add(savingRec)
    pushRecordToSupabase('saccoSavings', savingRec)

    const yearlyRec = {
      id: crypto.randomUUID(),
      memberId: id,
      year: '2026-2027',
      jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec,
      total,
      createdAt: now
    }
    await db.saccoYearlySavings.add(yearlyRec)
    pushRecordToSupabase('saccoYearlySavings', yearlyRec)

    await get().loadSaccoData()
    return memberRec
  },

  updateYear2Member: async (id, data) => {
    const existing = await db.saccoMembers.get(id)
    if (!existing) return
    const jan = data.jan !== undefined ? Number(data.jan) || 0 : existing.jan
    const feb = data.feb !== undefined ? Number(data.feb) || 0 : existing.feb
    const mar = data.mar !== undefined ? Number(data.mar) || 0 : existing.mar
    const apr = data.apr !== undefined ? Number(data.apr) || 0 : existing.apr
    const may = data.may !== undefined ? Number(data.may) || 0 : existing.may
    const jun = data.jun !== undefined ? Number(data.jun) || 0 : existing.jun
    const jul = data.jul !== undefined ? Number(data.jul) || 0 : existing.jul
    const aug = data.aug !== undefined ? Number(data.aug) || 0 : existing.aug
    const sep = data.sep !== undefined ? Number(data.sep) || 0 : existing.sep
    const oct = data.oct !== undefined ? Number(data.oct) || 0 : existing.oct
    const nov = data.nov !== undefined ? Number(data.nov) || 0 : existing.nov
    const dec = data.dec !== undefined ? Number(data.dec) || 0 : existing.dec
    const total = data.total !== undefined ? Number(data.total) || 0 : (jan + feb + mar + apr + may + jun + jul + aug + sep + oct + nov + dec)
    const sharesAmt = data.shares !== undefined ? Number(data.shares) || 0 : existing.shares
    const admin = data.admin !== undefined ? Number(data.admin) || 0 : existing.admin
    const savings = data.savings !== undefined ? Number(data.savings) || 0 : existing.savings
    const withdrawable = data.withdrawable !== undefined ? Number(data.withdrawable) || 0 : existing.withdrawable
    const mandatory = data.mandatory !== undefined ? Number(data.mandatory) || 0 : Math.max(0, savings - withdrawable)
    const requested = data.requested !== undefined ? Number(data.requested) || 0 : existing.requested
    const difference = data.difference !== undefined ? Number(data.difference) || 0 : (total - (sharesAmt + admin + savings))
    const noOfShares = data.noOfShares !== undefined ? Number(data.noOfShares) || 0 : Math.max(1, Math.floor(sharesAmt / 100000))

    const updated = {
      ...existing,
      ...data,
      name: data.name ? cleanName(data.name) : existing.name,
      jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec,
      total,
      shares: sharesAmt,
      admin,
      savings,
      mandatory,
      withdrawable,
      requested,
      difference,
      noOfShares,
      sheetSource: 'Financial Year 2'
    }

    await db.saccoMembers.update(id, updated)
    pushRecordToSupabase('saccoMembers', updated)

    const yearly = await db.saccoYearlySavings.where('memberId').equals(id).first()
    if (yearly) {
      const updatedYearly = { ...yearly, jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec, total }
      await db.saccoYearlySavings.update(yearly.id, updatedYearly)
      pushRecordToSupabase('saccoYearlySavings', updatedYearly)
    }

    await get().loadSaccoData()
    return updated
  },

  addInvestorRecord: async (data) => {
    const now = new Date().toISOString()
    const id = crypto.randomUUID()
    const name = cleanName(data.name || 'New Investor')
    const programAmt = Number(data.programAmount || data.program) || 8000000
    const paidAmt = Number(data.investmentAmount || data.paid) || 0
    const balanceAmt = Number(data.balance !== undefined ? data.balance : Math.max(0, programAmt - paidAmt))
    const statusVal = String(data.status || (balanceAmt === 0 && paidAmt > 0 ? 'CLEARED' : 'PENDING')).trim()
    const isCleared = (balanceAmt === 0 && paidAmt > 0) || statusVal.toUpperCase() === 'CLEARED'

    let member = get().members.find(m => cleanName(m.name).toLowerCase() === name.toLowerCase())
    let memberId = member ? member.id : crypto.randomUUID()

    if (!member) {
      const newMem = {
        id: memberId,
        name,
        phone: '',
        nin: '',
        category: ['Saving Member', 'Investor', 'Money Maker'],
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
    }

    const invRecord = {
      id,
      memberId,
      name,
      category: 'Money Maker',
      investorType: 'Money Maker',
      investmentPhase: 'Phase 1 & 2',
      marketingStrategy: false,
      investmentAmount: paidAmt,
      programAmount: programAmt,
      balance: balanceAmt,
      status: isCleared ? 'CLEARED' : 'PENDING',
      moneyMakerAmount: Math.round((programAmt / 8000000) * 350000),
      cowsPerYear: 0,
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

    const updated = {
      ...existing,
      ...data,
      name,
      programAmount: programAmt,
      investmentAmount: paidAmt,
      balance: balanceAmt,
      status: isCleared ? 'CLEARED' : 'PENDING',
      moneyMakerAmount: Math.round((programAmt / 8000000) * 350000)
    }

    await db.saccoInvestors.update(id, updated)
    pushRecordToSupabase('saccoInvestors', updated)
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

    const newMembers = []
    const newShares = []
    const newSavings = []
    const newYearly = []
    const newInvestors = []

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
          const name = cleanName(rawName)
          const program = Number(row[progCol]) || 8000000
          const paid = Number(row[paidCol]) || 0
          const balance = Number(row[balCol]) || Math.max(0, program - paid)
          const status = String(row[statusCol] || (balance === 0 && paid > 0 ? 'CLEARED' : 'PENDING')).trim()
          const isCleared = (balance === 0 && paid > 0) || status.toUpperCase() === 'CLEARED'

          let memberId = crypto.randomUUID()
          newInvestors.push({
            id: crypto.randomUUID(),
            memberId,
            name,
            category: 'Money Maker',
            investorType: 'Money Maker',
            investmentPhase: 'Phase 1 & 2',
            marketingStrategy: false,
            investmentAmount: paid,
            programAmount: program,
            balance,
            status: isCleared ? 'CLEARED' : 'PENDING',
            moneyMakerAmount: Math.round((program / 8000000) * 350000),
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
          const rawName = String(row[nameCol] || '').trim()
          if (!rawName || rawName.toUpperCase() === 'TOTALS' || rawName.toUpperCase() === 'TOTAL') continue
          const name = cleanName(rawName)
          const memberId = crypto.randomUUID()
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

          newMembers.push({
            id: memberId, name, phone: '', nin: '', category: ['Saving Member'], photo: '',
            correctBalance, jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec,
            total, shares: sharesAmt, admin, savings, mandatory, withdrawable, requested, difference, noOfShares,
            sheetSource: 'Financial Year 1', createdAt: now
          })
          newShares.push({ id: crypto.randomUUID(), memberId, shareCount: noOfShares, createdAt: now })
          newSavings.push({ id: crypto.randomUUID(), memberId, savingAmount: savings || total, updatedAt: now })
          newYearly.push({ id: crypto.randomUUID(), memberId, year: '2026', jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec, total, createdAt: now })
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
          const name = cleanName(rawName)
          const memberId = crypto.randomUUID()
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

          newMembers.push({
            id: memberId, name, phone: '', nin: '', category: ['Saving Member'], photo: '',
            correctBalance: 0, jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec,
            total, shares: sharesAmt, admin, savings, mandatory, withdrawable, requested, difference, noOfShares,
            sheetSource: 'Financial Year 2', createdAt: now
          })
          newShares.push({ id: crypto.randomUUID(), memberId, shareCount: noOfShares, createdAt: now })
          newSavings.push({ id: crypto.randomUUID(), memberId, savingAmount: savings || total, updatedAt: now })
          newYearly.push({ id: crypto.randomUUID(), memberId, year: '2026-2027', jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec, total, createdAt: now })
          year2Count++
        }
      }
    }

    if (newMembers.length > 0) {
      await db.saccoMembers.bulkPut(newMembers)
      await db.saccoShares.bulkPut(newShares)
      await db.saccoSavings.bulkPut(newSavings)
      await db.saccoYearlySavings.bulkPut(newYearly)
    }
    if (newInvestors.length > 0) {
      await db.saccoInvestors.bulkPut(newInvestors)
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
      totalImported: newMembers.length + newInvestors.length,
      year1Count,
      year2Count,
      investorCount
    }
  }
`;

const newCode = code.slice(0, lastBraceIndex) + ',\n' + methodsToAdd + '\n}))\n';
fs.writeFileSync('src/store/useSaccoStore.js', newCode, 'utf8');
console.log('✅ Successfully added smart methods to useSaccoStore.js');

