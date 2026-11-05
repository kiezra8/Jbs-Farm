const fs = require('fs');

// 1. Update src/store/useSaccoStore.js to perfectly parse INVESTOR FILE.xlsx with 2-name fuzzy deduplication
let storeCode = fs.readFileSync('src/store/useSaccoStore.js', 'utf8');

// Ensure matchTwoFamiliarNames and normalizeWords are in useSaccoStore.js
if (!storeCode.includes('function matchTwoFamiliarNames(')) {
  const helperCode = `
export function normalizeWords(name) {
  return String(name || '')
    .toUpperCase()
    .replace(/[\\u200B-\\u200D\\uFEFF\\u2060\\u00A0]/g, '')
    .replace(/[^A-Z0-9\\s]/g, ' ')
    .split(/\\s+/)
    .filter(w => w.length >= 3 && !['THE', 'AND', 'FOR', 'WITH', 'MR', 'MRS', 'MS', 'DR'].includes(w))
}

export function matchTwoFamiliarNames(nameA, nameB) {
  if (!nameA || !nameB) return false
  const cleanA = String(nameA).trim().toUpperCase()
  const cleanB = String(nameB).trim().toUpperCase()
  if (cleanA === cleanB) return true

  const wordsA = normalizeWords(cleanA)
  const wordsB = normalizeWords(cleanB)

  let matches = 0
  for (const wa of wordsA) {
    if (wordsB.some(wb => wb === wa || (wa.length >= 4 && wb.startsWith(wa.slice(0, 4))) || (wb.length >= 4 && wa.startsWith(wb.slice(0, 4))))) {
      matches++
    }
  }
  return matches >= 2
}
`;
  storeCode = helperCode + '\n' + storeCode;
}

// Now update importSmartExcel in useSaccoStore.js for investor parsing
const oldInvestorParsingMarker = '// --- PARSE INVESTMENT CLUB ---';
const invIdx = storeCode.indexOf(oldInvestorParsingMarker);

if (invIdx !== -1) {
  // Find where year 1 parsing starts
  const year1Marker = '} else if (shouldParseYear1) {';
  const y1Idx = storeCode.indexOf(year1Marker, invIdx);

  const newInvestorParser = `// --- PARSE INVESTMENT CLUB (Matches INVESTOR FILE.xlsx structure) ---
        let noCol = headers.findIndex(h => h === 'NO' || h === '#' || h === 'S/N')
        let progCol = headers.findIndex(h => h === 'AMOUNT' || h.includes('PROGRAM') || h.includes('TARGET'))
        let paidCol = headers.findIndex(h => h === 'PAID' || h.includes('INVEST'))
        let balCol = headers.findIndex(h => h.includes('BAL'))
        let catCol = headers.findIndex(h => h === 'CATEGORY' || h.includes('CAT'))
        let mmCol = headers.findIndex(h => h === 'MM')
        let nfCol = headers.findIndex(h => h === 'NF')
        let statusCol = headers.findIndex(h => h.includes('STATUS'))

        if (nameCol === -1) nameCol = 1
        if (catCol === -1) catCol = 2
        if (progCol === -1) progCol = 3
        if (paidCol === -1) paidCol = 4
        if (balCol === -1) balCol = 5
        if (mmCol === -1) mmCol = 6
        if (nfCol === -1) nfCol = 7

        for (let r = headerIdx + 1; r < rawRows.length; r++) {
          const row = rawRows[r]
          if (!row) continue
          const rawName = String(row[nameCol] || '').trim()
          if (!rawName || rawName.toUpperCase().includes('TOTAL')) continue
          const rawUpper = rawName.toUpperCase()
          const cName = cleanName(rawName)
          if (!cName) continue

          const rawCat = String(row[catCol] || '').trim().toUpperCase()
          let investorType = 'Money Maker'
          if (rawCat.includes('MONEY') && rawCat.includes('FARM')) {
            investorType = 'Money & Farmer'
          } else if (rawCat.includes('FARM') || rawUpper.includes('FARM') || rawUpper.includes('COW')) {
            investorType = 'New Farmer'
          } else {
            investorType = 'Money Maker'
          }

          const rawProg = parseAmount(row[progCol])
          const paid = parseAmount(row[paidCol])
          let balance = parseAmount(row[balCol])
          
          let program = rawProg
          if (!program || program === 0) {
            program = (paid > 0 && balance > 0) ? (paid + balance) : (paid > 8000000 ? 16000000 : 8000000)
          }
          if (balance === 0 && paid < program) {
            balance = Math.max(0, program - paid)
          }

          const mm = Number(row[mmCol]) || (investorType.includes('Money') ? 1 : 0)
          const nf = Number(row[nfCol]) || (investorType.includes('Farmer') ? (program > 8000000 ? 2 : 1) : 0)

          const statusVal = String(row[statusCol] || (balance === 0 && paid > 0 ? 'CLEARED' : 'PENDING')).trim()
          const isCleared = (balance === 0 && paid > 0) || statusVal.toUpperCase() === 'CLEARED'

          // Match against existing members by checking 2 familiar names!
          let matchedMember = null
          const subNames = rawName.includes('&') ? rawName.split('&') : [rawName]
          
          for (const m of existingMembers) {
            for (const part of subNames) {
              if (matchTwoFamiliarNames(part, m.name)) {
                matchedMember = m
                break
              }
            }
            if (matchedMember) break
          }

          let memberId = ''
          if (matchedMember) {
            memberId = matchedMember.id
            const currentCats = normalizeCategoryArray(matchedMember.category).filter(c => c !== 'Investor')
            if (!currentCats.includes(investorType)) currentCats.push(investorType)
            matchedMember.category = currentCats
            membersToPutMap.set(matchedMember.id, matchedMember)
          } else {
            // Check in membersToPutMap
            for (const [mid, m] of membersToPutMap.entries()) {
              for (const part of subNames) {
                if (matchTwoFamiliarNames(part, m.name)) {
                  matchedMember = m
                  memberId = mid
                  break
                }
              }
              if (matchedMember) break
            }

            if (!matchedMember) {
              memberId = crypto.randomUUID()
              const newMem = {
                id: memberId,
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
                admin: 0,
                savings: 0,
                mandatory: 0,
                withdrawable: 0,
                requested: 0,
                difference: 0,
                noOfShares: 0,
                sheetSource: 'INVESTMENT PHASE',
                createdAt: now
              }
              membersToPutMap.set(memberId, newMem)
            }
          }

          const fileNo = Number(row[noCol]) || (r - headerIdx)

          investorsToPut.push({
            id: crypto.randomUUID(),
            memberId,
            name: cName,
            category: investorType,
            investorType,
            investmentPhase: 'Phase 3',
            marketingStrategy: false,
            programAmount: program,
            investmentAmount: paid,
            balance,
            status: isCleared ? 'CLEARED' : 'PENDING',
            moneyMakerAmount: mm,
            cowsPerYear: nf,
            no: fileNo,
            createdAt: now
          })
          investorCount++
        }
      `;

  storeCode = storeCode.slice(0, invIdx) + newInvestorParser + '\n        ' + storeCode.slice(y1Idx);
  fs.writeFileSync('src/store/useSaccoStore.js', storeCode, 'utf8');
  console.log('✅ Updated importSmartExcel to parse INVESTOR FILE.xlsx columns cleanly.');
} else {
  console.log('⚠️ Could not locate oldInvestorParsingMarker');
}

