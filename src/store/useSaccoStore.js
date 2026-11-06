
export function normalizeWords(name) {
  return String(name || '')
    .toUpperCase()
    .replace(/[\u200B-\u200D\uFEFF\u2060\u00A0]/g, '')
    .replace(/[^A-Z0-9\s]/g, ' ')
    .split(/\s+/)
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

import seedData from '../db/sacco_seed.json'
import { create } from 'zustand'
import { db } from '../db/schema'
import { format } from 'date-fns'

// Push Sacco records to Supabase for instant cross-device sync and cloud persistence
async function pushRecordToSupabase(table, record) {
  try {
    const { upsertSaccoRecord } = await import('../services/supabaseSyncEngine')
    await upsertSaccoRecord(table, record)
  } catch (_) {}
}

async function removeRecordFromSupabase(table, id) {
  try {
    const { deleteSaccoRecord } = await import('../services/supabaseSyncEngine')
    await deleteSaccoRecord(table, id)
  } catch (_) {}
}

export const cleanName = (name) => {
  if (!name) return '';
  let n = String(name);
  // Strip zero-width, byte order mark, and invisible unicode characters
  n = n.replace(/[\u200B-\u200D\uFEFF\u2060\u00A0]/g, '');
  n = n.replace(/✅/g, '');
  n = n.replace(/bal\.?\s*\d+[\d\.,]*\s*[m]?(illion)?/gi, '');
  n = n.replace(/\b\d+[\d\.,]*\s*m\b/gi, '');
  n = n.replace(/\bbal\b.*/gi, '');
  n = n.replace(/[\-\–\—]/g, ' ');
  n = n.replace(/^(mr\.|mrs\.|ms\.|dr\.|mr|mrs|ms|dr)\b/gi, '');
  n = n.replace(/[\.\,\(\)\&\:\/\;\*\?\"\']/g, ' ');
  n = n.replace(/\b(and|with|or)\b/gi, ' ');
  n = n.replace(/\s+/g, ' ');
  return n.trim();
};

export const normalizeCategoryArray = (cat) => {
  if (!cat) return ['Saving Member'];
  let list = [];
  if (Array.isArray(cat)) {
    for (const item of cat) {
      if (typeof item === 'string' && (item.startsWith('[') || item.includes('"'))) {
        try {
          const parsed = JSON.parse(item);
          if (Array.isArray(parsed)) list.push(...parsed);
          else list.push(parsed);
        } catch (_) {
          list.push(item);
        }
      } else if (typeof item === 'string' && item.includes(',')) {
        list.push(...item.split(',').map(s => s.trim()));
      } else {
        list.push(item);
      }
    }
  } else if (typeof cat === 'string') {
    try {
      if (cat.trim().startsWith('[')) {
        const parsed = JSON.parse(cat);
        if (Array.isArray(parsed)) list.push(...parsed);
        else list.push(parsed);
      } else {
        list.push(...cat.split(',').map(s => s.trim()));
      }
    } catch (_) {
      list.push(cat);
    }
  }
  const cleaned = Array.from(new Set(list.map(s => String(s).trim()).filter(Boolean)));
  return cleaned.length > 0 ? cleaned : ['Saving Member'];
};

export const getSortedWords = (name) => {
  const cleaned = cleanName(name).toLowerCase().replace(/\b\d+\b/g, '');
  return cleaned.split(' ').filter(w => w.length > 1).sort().join(' ');
};

export const findMatchingMember = (members, targetName) => {
  if (!targetName || !Array.isArray(members)) return null;
  const targetCleaned = cleanName(targetName).toLowerCase();
  const targetSorted = getSortedWords(targetName);

  return members.find(m => {
    if (!m || !m.name) return false;
    const mCleaned = cleanName(m.name).toLowerCase();
    if (mCleaned === targetCleaned && targetCleaned.length > 0) return true;

    const mSorted = getSortedWords(m.name);
    if (mSorted === targetSorted && targetSorted.length > 0) return true;

    const mWords = mSorted.split(' ').filter(Boolean);
    const targetWords = targetSorted.split(' ').filter(Boolean);
    if (mWords.length > 0 && targetWords.length > 0 && Math.abs(mWords.length - targetWords.length) <= 1) {
      return targetWords.every(targetW => 
        mWords.some(mW => mW.startsWith(targetW) || targetW.startsWith(mW))
      );
    }

    return false;
  }) || null;
};


export const useSaccoStore = create((set, get) => ({
  members: [],
  shares: [],
  investors: [],
  transactions: [],
  savings: [],
  yearlySavings: [],
  selectedYear: '2026',
  loading: false,

  setSelectedYear: async (year) => {
    set({ selectedYear: String(year) })
    await get().loadSaccoData()
  },

  clearDatabase: async () => {
    set({ loading: true })
    // Clear local IndexedDB (never touches finances / petty cash)
    await Promise.all([
      db.saccoMembers.clear(),
      db.saccoShares.clear(),
      db.saccoInvestors.clear(),
      db.saccoTransactions.clear(),
      db.saccoSavings.clear(),
      db.saccoYearlySavings.clear()
    ])
    set({ members: [], shares: [], investors: [], transactions: [], savings: [], yearlySavings: [], loading: false })
    // Also clear in Supabase so all devices see the deletion (finances/petty cash table excluded)
    try {
      const { clearSaccoTable } = await import('../services/supabaseSyncEngine')
      await Promise.all([
        clearSaccoTable('saccoMembers'),
        clearSaccoTable('saccoShares'),
        clearSaccoTable('saccoInvestors'),
        clearSaccoTable('saccoTransactions'),
        clearSaccoTable('saccoSavings'),
        clearSaccoTable('saccoYearlySavings')
      ])
    } catch (e) {
      console.warn('Supabase clear failed:', e)
    }
  },

  clearPhase3Investors: async () => {
    set({ loading: true })
    const allInvestors = await db.saccoInvestors.toArray()
    const phase3Investors = allInvestors.filter(i => i.investmentPhase === 'Phase 3')
    if (phase3Investors.length > 0) {
      await db.saccoInvestors.bulkDelete(phase3Investors.map(i => i.id))
      
      // Also clean up members that were strictly created from Phase 3 import
      const allMembers = await db.saccoMembers.toArray()
      const phase3MemberIds = phase3Investors.map(i => i.memberId)
      
      // Optional: Delete the members, shares, and savings of those who were ONLY Phase 3 investors
      // For safety, we just delete their investor records. The user wants the 126 Phase 3 investors gone.
      // If we need to delete the member as well to clean up:
      const membersToDelete = allMembers.filter(m => phase3MemberIds.includes(m.id) && m.sheetSource === 'PHASE 3')
      if (membersToDelete.length > 0) {
        await db.saccoMembers.bulkDelete(membersToDelete.map(m => m.id))
        
        const sharesToDelete = await db.saccoShares.where('memberId').anyOf(membersToDelete.map(m => m.id)).toArray()
        if (sharesToDelete.length > 0) await db.saccoShares.bulkDelete(sharesToDelete.map(s => s.id))

        const savingsToDelete = await db.saccoSavings.where('memberId').anyOf(membersToDelete.map(m => m.id)).toArray()
        if (savingsToDelete.length > 0) await db.saccoSavings.bulkDelete(savingsToDelete.map(s => s.id))
      }
    }
    await get().loadSaccoData()
  },

  loadSaccoData: async () => {
    set({ loading: true })
    let [members, shares, investors, transactions, savings, yearlySavings] = await Promise.all([
      db.saccoMembers.toArray(),
      db.saccoShares.toArray(),
      db.saccoInvestors.toArray(),
      db.saccoTransactions.toArray(),
      db.saccoSavings.toArray(),
      db.saccoYearlySavings.toArray()
    ])

    // If local database is empty, sync from Supabase cloud (never force seedData)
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
    }

    // Enforce "minimum one share" rule. Auto-heal any records with < 1 shares.
    const now = new Date().toISOString()
    
    // Check if saving members have a shares and savings record. Pure investors NEVER get shares/savings!
    for (const member of members) {
      const cats = normalizeCategoryArray(member.category)
      const isSavingMember = cats.includes('Saving Member') || (member.sheetSource && member.sheetSource.includes('Year'))
      if (!isSavingMember) continue // Pure investors: do NOT create shares or savings

      let share = shares.find(s => s.memberId === member.id)
      if (!share) {
        const id = crypto.randomUUID()
        const newShare = { id, memberId: member.id, shareCount: Number(member.noOfShares) || 0, createdAt: now }
        await db.saccoShares.add(newShare)
        shares.push(newShare)
      }

      let saving = savings.find(s => s.memberId === member.id)
      if (!saving) {
        const id = crypto.randomUUID()
        const newSaving = { id, memberId: member.id, savingAmount: 0, updatedAt: now }
        await db.saccoSavings.add(newSaving)
        savings.push(newSaving)
      }
    }

    // 1. Clean member names (strip zero-width spaces, invisible characters, trim)
    for (const m of members) {
      if (!m.name) continue
      const cleaned = cleanName(m.name)
      if (m.name !== cleaned) {
        m.name = cleaned
        await db.saccoMembers.update(m.id, { name: cleaned })
        pushRecordToSupabase('saccoMembers', { ...m, name: cleaned })
      }
    }

    // 2. Merge duplicate members if any exist (across ALL members, including Phase 3)
    const nameGroups = {}
    for (const m of members) {
      if (!m.name) continue
      const key = getSortedWords(m.name)
      if (!key) continue
      if (!nameGroups[key]) nameGroups[key] = []
      nameGroups[key].push(m)
    }

    let mergedAny = false
    for (const [key, group] of Object.entries(nameGroups)) {
      if (group.length > 1) {
        mergedAny = true
        console.log(`⚠️ Found ${group.length} duplicates for "${key}". Merging...`)

        // Pick best primary: prefer member with savings > 50000, then has phone/nin, then non-Phase 3
        group.sort((a, b) => {
          const scoreA = ((Number(a.total) || 0) > 50000 ? 10 : 0) + (a.phone || a.nin ? 5 : 0) + (a.sheetSource !== 'PHASE 3' ? 2 : 0)
          const scoreB = ((Number(b.total) || 0) > 50000 ? 10 : 0) + (b.phone || b.nin ? 5 : 0) + (b.sheetSource !== 'PHASE 3' ? 2 : 0)
          return scoreB - scoreA
        })

        const primary = group[0]
        const duplicates = group.slice(1)

        let mergedCats = normalizeCategoryArray(primary.category)

        for (const dup of duplicates) {
          const dupCats = normalizeCategoryArray(dup.category)
          mergedCats = normalizeCategoryArray([...mergedCats, ...dupCats])

          if (!primary.phone && dup.phone) primary.phone = dup.phone
          if (!primary.nin && dup.nin) primary.nin = dup.nin
          if (!primary.photo && dup.photo) primary.photo = dup.photo

          if ((Number(primary.total) || 0) <= 50000 && (Number(dup.total) || 0) > 50000) {
            primary.total = dup.total
            primary.jan = dup.jan || primary.jan
            primary.feb = dup.feb || primary.feb
            primary.mar = dup.mar || primary.mar
            primary.apr = dup.apr || primary.apr
            primary.may = dup.may || primary.may
            primary.jun = dup.jun || primary.jun
            primary.jul = dup.jul || primary.jul
            primary.aug = dup.aug || primary.aug
            primary.sep = dup.sep || primary.sep
            primary.oct = dup.oct || primary.oct
            primary.nov = dup.nov || primary.nov
            primary.dec = dup.dec || primary.dec
          }

          // Re-point related records to primary
          const dupShares = await db.saccoShares.where({ memberId: dup.id }).toArray()
          for (const s of dupShares) {
            await db.saccoShares.update(s.id, { memberId: primary.id })
            pushRecordToSupabase('saccoShares', { ...s, memberId: primary.id })
          }

          const dupSavings = await db.saccoSavings.where({ memberId: dup.id }).toArray()
          for (const s of dupSavings) {
            await db.saccoSavings.update(s.id, { memberId: primary.id })
            pushRecordToSupabase('saccoSavings', { ...s, memberId: primary.id })
          }

          const dupInvestors = await db.saccoInvestors.where({ memberId: dup.id }).toArray()
          for (const i of dupInvestors) {
            await db.saccoInvestors.update(i.id, { memberId: primary.id, name: primary.name })
            pushRecordToSupabase('saccoInvestors', { ...i, memberId: primary.id, name: primary.name })
          }

          let dupTx = []
          try {
            dupTx = await db.saccoTransactions.where({ memberId: dup.id }).toArray()
          } catch (_) {
            const allTx = await db.saccoTransactions.toArray()
            dupTx = allTx.filter(t => t.memberId === dup.id)
          }
          for (const t of dupTx) {
            await db.saccoTransactions.update(t.id, { memberId: primary.id })
            pushRecordToSupabase('saccoTransactions', { ...t, memberId: primary.id })
          }

          const dupYearly = await db.saccoYearlySavings.where({ memberId: dup.id }).toArray()
          for (const y of dupYearly) {
            await db.saccoYearlySavings.update(y.id, { memberId: primary.id })
            pushRecordToSupabase('saccoYearlySavings', { ...y, memberId: primary.id })
          }

          // Delete duplicate locally and in cloud
          await db.saccoMembers.delete(dup.id)
          await removeRecordFromSupabase('saccoMembers', dup.id)
        }

        primary.category = mergedCats
        await db.saccoMembers.update(primary.id, {
          category: mergedCats,
          phone: primary.phone || '',
          nin: primary.nin || '',
          photo: primary.photo || '',
          total: primary.total || 0
        })
        await pushRecordToSupabase('saccoMembers', primary)
      }
    }

    if (mergedAny) {
      members = await db.saccoMembers.toArray()
      shares = await db.saccoShares.toArray()
      investors = await db.saccoInvestors.toArray()
      savings = await db.saccoSavings.toArray()
      yearlySavings = await db.saccoYearlySavings.toArray()
    }

    // 3. Link investors to members and ensure members are identified as investors
    for (const inv of investors) {
      let matchedMember = members.find(m => m.id === inv.memberId)
      if (!matchedMember && inv.name) {
        matchedMember = findMatchingMember(members, inv.name)
      }
      if (matchedMember) {
        const invUpdates = {}
        if (!inv.name || inv.name !== matchedMember.name) {
          invUpdates.name = matchedMember.name
          inv.name = matchedMember.name
        }
        if (inv.memberId !== matchedMember.id) {
          invUpdates.memberId = matchedMember.id
          inv.memberId = matchedMember.id
        }
        if (Object.keys(invUpdates).length > 0) {
          await db.saccoInvestors.update(inv.id, invUpdates)
          pushRecordToSupabase('saccoInvestors', { ...inv, ...invUpdates })
        }

        // Ensure member's category contains Investor and investorType
        const currentCats = normalizeCategoryArray(matchedMember.category)
        const invType = inv.investorType || inv.category || 'Money Maker'
        const newCats = Array.from(new Set([...currentCats, 'Investor', invType]))
        // Update if 'Investor' tag missing OR investor type tag missing (not just length check)
        const needsUpdate = !currentCats.includes('Investor') || !currentCats.includes(invType)
        if (needsUpdate) {
          matchedMember.category = newCats
          await db.saccoMembers.update(matchedMember.id, { category: newCats })
          pushRecordToSupabase('saccoMembers', { ...matchedMember, category: newCats })
        }
      }
    }

    // 4. Admin fee is read directly from Excel — no enforcement override.

    // 5. Migrate any existing members' monthly data to saccoYearlySavings (for 2026)
    const selectedYear = get().selectedYear || '2026'
    if (yearlySavings.length === 0 && members.length > 0) {
      const nowNow = new Date().toISOString()
      for (const m of members) {
        const hasData = m.jan || m.feb || m.mar || m.apr || m.may || m.jun || m.jul || m.aug || m.sep || m.oct || m.nov || m.dec
        if (hasData) {
          await db.saccoYearlySavings.add({
            id: crypto.randomUUID(),
            memberId: m.id,
            year: '2026',
            jan: m.jan || 0,
            feb: m.feb || 0,
            mar: m.mar || 0,
            apr: m.apr || 0,
            may: m.may || 0,
            jun: m.jun || 0,
            jul: m.jul || 0,
            aug: m.aug || 0,
            sep: m.sep || 0,
            oct: m.oct || 0,
            nov: m.nov || 0,
            dec: m.dec || 0,
            total: m.total || 0,
            createdAt: nowNow
          })
        }
      }
      yearlySavings = await db.saccoYearlySavings.toArray()
    }

    // 6. Map the selected year's savings and investor details onto member objects
    const mappedMembers = members.map(m => {
      const yearly = yearlySavings.find(y => y.memberId === m.id && String(y.year) === selectedYear)
      const parsedCategory = normalizeCategoryArray(m.category)

      const invObj = investors.find(i => i.memberId === m.id || (m.name && i.name && cleanName(i.name).toLowerCase() === cleanName(m.name).toLowerCase()))
      const investmentAmount = Number(invObj?.investmentAmount) || 0
      const isInvestor = parsedCategory.some(c => ['Investor', 'Money Maker', 'New Farmer', 'Phase 3'].includes(c)) || !!invObj || investmentAmount > 0

      if (isInvestor && !parsedCategory.includes('Investor')) {
        parsedCategory.push('Investor')
      }
      if (invObj?.investorType && !parsedCategory.includes(invObj.investorType)) {
        parsedCategory.push(invObj.investorType)
      }

      return {
        ...m,
        category: parsedCategory,
        investmentAmount,
        investorType: invObj?.investorType || (isInvestor ? 'Money Maker' : null),
        isInvestor,
        jan: yearly?.jan || 0,
        feb: yearly?.feb || 0,
        mar: yearly?.mar || 0,
        apr: yearly?.apr || 0,
        may: yearly?.may || 0,
        jun: yearly?.jun || 0,
        jul: yearly?.jul || 0,
        aug: yearly?.aug || 0,
        sep: yearly?.sep || 0,
        oct: yearly?.oct || 0,
        nov: yearly?.nov || 0,
        dec: yearly?.dec || 0,
        total: yearly?.total || m.total || 0
      }
    })

    set({ members: mappedMembers, shares, investors, transactions, savings, yearlySavings, loading: false })
  },


  addMember: async (member, financialYear = '2026') => {
    // Prevent duplicate names: check if member with this name already exists
    const existing = findMatchingMember(get().members, member.name)
    if (existing) {
      const mergedCats = normalizeCategoryArray([...(existing.category || []), ...(Array.isArray(member.category) ? member.category : [member.category || 'Saving Member'])])
      return await get().updateMember(existing.id, {
        ...existing,
        ...member,
        category: mergedCats
      }, financialYear)
    }

    const now = new Date().toISOString()
    const id = crypto.randomUUID()
    
    // Ensure category is an array for multiple selections
    const categoryArray = normalizeCategoryArray(member.category)
    const record = { ...member, name: cleanName(member.name), category: categoryArray, id, createdAt: now }
    
    await db.saccoMembers.add(record)
    pushRecordToSupabase('saccoMembers', record)
    
    // Create initial shares record - MINIMUM 1 share
    const shareId = crypto.randomUUID()
    const shareRecord = { id: shareId, memberId: id, shareCount: member.noOfShares || 1, createdAt: now }
    await db.saccoShares.add(shareRecord)
    pushRecordToSupabase('saccoShares', shareRecord)

    // Create initial savings record
    const savingId = crypto.randomUUID()
    const savingRecord = { id: savingId, memberId: id, savingAmount: member.total || 0, updatedAt: now }
    await db.saccoSavings.add(savingRecord)
    pushRecordToSupabase('saccoSavings', savingRecord)

    // Save yearly data for the selected financial year
    const yearlyId = crypto.randomUUID()
    const yearlyRecord = {
      id: yearlyId,
      memberId: id,
      year: financialYear,
      jan: member.jan || 0, feb: member.feb || 0, mar: member.mar || 0,
      apr: member.apr || 0, may: member.may || 0, jun: member.jun || 0,
      jul: member.jul || 0, aug: member.aug || 0, sep: member.sep || 0,
      oct: member.oct || 0, nov: member.nov || 0, dec: member.dec || 0,
      total: member.total || 0,
      createdAt: now
    }
    await db.saccoYearlySavings.add(yearlyRecord)
    pushRecordToSupabase('saccoYearlySavings', yearlyRecord)

    // If Category includes Investor, initialize Investor record
    if (categoryArray.includes('Investor')) {
      const invId = crypto.randomUUID()
      const invRecord = {
        id: invId,
        memberId: id,
        category: 'Money Maker', 
        investorType: 'Money Maker',
        investmentPhase: 'Phase 1',
        marketingStrategy: false,
        investmentAmount: 8000000,
        programAmount: 8000000,
        balance: 0,
        status: 'CLEARED',
        moneyMakerAmount: 350000,
        cowsPerYear: 0,
        createdAt: now
      }
      await db.saccoInvestors.add(invRecord)
      pushRecordToSupabase('saccoInvestors', invRecord)
    }

    await get().loadSaccoData()
    return record
  },

  updateMember: async (id, data, financialYear = '2026') => {
    let categoryArray = Array.isArray(data.category) ? [...data.category] : [data.category || 'Saving Member']
    
    // Preserve any existing investor configuration types so biodata updates do not revert them
    const existingInv = get().investors.find(i => i.memberId === id) || await db.saccoInvestors.where('memberId').equals(id).first()
    const isInvestor = categoryArray.some(c => ['Investor', 'Money Maker', 'New Farmer'].includes(c))
    if (isInvestor) {
      if (!categoryArray.includes('Investor')) categoryArray.push('Investor')
      const invType = existingInv?.investorType || 'Money Maker'
      if (!categoryArray.includes(invType)) categoryArray.push(invType)
      
      const otherType = invType === 'Money Maker' ? 'New Farmer' : 'Money Maker'
      categoryArray = categoryArray.filter(c => c !== otherType && c !== 'Phase 3')
    }

    const updatedData = { ...data, category: categoryArray }
    await db.saccoMembers.update(id, updatedData)
    const freshMem = await db.saccoMembers.get(id)
    if (freshMem) pushRecordToSupabase('saccoMembers', freshMem)
    
    // Update or create yearly data
    const existingYearly = await db.saccoYearlySavings.where({ memberId: id }).toArray()
    const yearEntry = existingYearly.find(y => String(y.year) === String(financialYear))
    
    if (yearEntry) {
      await db.saccoYearlySavings.update(yearEntry.id, {
        jan: data.jan || 0, feb: data.feb || 0, mar: data.mar || 0,
        apr: data.apr || 0, may: data.may || 0, jun: data.jun || 0,
        jul: data.jul || 0, aug: data.aug || 0, sep: data.sep || 0,
        oct: data.oct || 0, nov: data.nov || 0, dec: data.dec || 0,
        total: data.total || 0
      })
    } else {
      await db.saccoYearlySavings.add({
        id: crypto.randomUUID(),
        memberId: id,
        year: financialYear,
        jan: data.jan || 0, feb: data.feb || 0, mar: data.mar || 0,
        apr: data.apr || 0, may: data.may || 0, jun: data.jun || 0,
        jul: data.jul || 0, aug: data.aug || 0, sep: data.sep || 0,
        oct: data.oct || 0, nov: data.nov || 0, dec: data.dec || 0,
        total: data.total || 0,
        createdAt: new Date().toISOString()
      })
    }
    
    if (categoryArray.includes('Investor') && !existingInv) {
      const invId = crypto.randomUUID()
      const newInvRecord = {
        id: invId,
        memberId: id,
        category: 'Money Maker',
        investorType: 'Money Maker',
        investmentPhase: 'Phase 1',
        marketingStrategy: false,
        investmentAmount: 8000000,
        programAmount: 8000000,
        balance: 0,
        status: 'CLEARED',
        moneyMakerAmount: 350000,
        cowsPerYear: 0,
        createdAt: new Date().toISOString()
      }
      await db.saccoInvestors.add(newInvRecord)
      pushRecordToSupabase('saccoInvestors', newInvRecord)
    } else if (!categoryArray.includes('Investor') && existingInv) {
      await db.saccoInvestors.delete(existingInv.id)
      removeRecordFromSupabase('saccoInvestors', existingInv.id)
    }

    await get().loadSaccoData()
  },

  deleteMember: async (id) => {
    await db.saccoMembers.delete(id)
    removeRecordFromSupabase('saccoMembers', id)
    
    // Delete related shares
    const share = get().shares.find(s => s.memberId === id)
    if (share) {
      await db.saccoShares.delete(share.id)
      removeRecordFromSupabase('saccoShares', share.id)
    }

    // Delete related savings
    const saving = get().savings.find(s => s.memberId === id)
    if (saving) {
      await db.saccoSavings.delete(saving.id)
      removeRecordFromSupabase('saccoSavings', saving.id)
    }

    // Delete related investor info
    const inv = get().investors.find(i => i.memberId === id)
    if (inv) {
      await db.saccoInvestors.delete(inv.id)
      removeRecordFromSupabase('saccoInvestors', inv.id)
    }

    // Delete related yearly savings
    const yearlySavingsToDelete = await db.saccoYearlySavings.where('memberId').equals(id).toArray()
    for (const ys of yearlySavingsToDelete) {
      await db.saccoYearlySavings.delete(ys.id)
      removeRecordFromSupabase('saccoYearlySavings', ys.id)
    }

    await get().loadSaccoData()
  },

  updateShares: async (memberId, shareCount) => {
    const existing = get().shares.find(s => s.memberId === memberId)
    // Enforce minimum 1 share
    const count = Math.max(1, Number(shareCount) || 1)
    
    if (existing) {
      await db.saccoShares.update(existing.id, { shareCount: count })
      pushRecordToSupabase('saccoShares', { ...existing, shareCount: count })
    } else {
      const newRec = {
        id: crypto.randomUUID(),
        memberId,
        shareCount: count,
        createdAt: new Date().toISOString()
      }
      await db.saccoShares.add(newRec)
      pushRecordToSupabase('saccoShares', newRec)
    }
    await get().loadSaccoData()
  },

  updateSavings: async (memberId, savingAmount) => {
    const existing = get().savings.find(s => s.memberId === memberId)
    const amount = Number(savingAmount) || 0
    const now = new Date().toISOString()
    
    if (existing) {
      await db.saccoSavings.update(existing.id, { 
        savingAmount: amount,
        updatedAt: now 
      })
      pushRecordToSupabase('saccoSavings', { ...existing, savingAmount: amount, updatedAt: now })
    } else {
      const newRec = {
        id: crypto.randomUUID(),
        memberId,
        savingAmount: amount,
        updatedAt: now
      }
      await db.saccoSavings.add(newRec)
      pushRecordToSupabase('saccoSavings', newRec)
    }
    await get().loadSaccoData()
  },

  convertSavingsToShares: async (memberId, shareCountToBuy) => {
    const sharesObj = get().shares.find(s => s.memberId === memberId)
    const savingsObj = get().savings.find(s => s.memberId === memberId)
    const memberObj = get().members.find(m => m.id === memberId)
    
    if (!sharesObj || !savingsObj || !memberObj) return { success: false, error: 'Member records not found' }
    
    const countToBuy = Math.floor(Number(shareCountToBuy) || 0)
    if (countToBuy <= 0) return { success: false, error: 'Must buy at least 1 share' }
    
    const cost = countToBuy * 100000
    if (savingsObj.savingAmount < cost) {
      return { success: false, error: `Insufficient savings. Need ${cost.toLocaleString()} UGX but only have ${savingsObj.savingAmount.toLocaleString()} UGX.` }
    }
    
    const now = new Date().toISOString()
    // Deduct from savings
    const newSavingsAmount = savingsObj.savingAmount - cost
    await db.saccoSavings.update(savingsObj.id, {
      savingAmount: newSavingsAmount,
      updatedAt: now
    })
    pushRecordToSupabase('saccoSavings', { ...savingsObj, savingAmount: newSavingsAmount, updatedAt: now })
    
    // Add to shares
    const newSharesCount = sharesObj.shareCount + countToBuy
    await db.saccoShares.update(sharesObj.id, {
      shareCount: newSharesCount
    })
    pushRecordToSupabase('saccoShares', { ...sharesObj, shareCount: newSharesCount })
    
    // Add transaction to ledger
    await get().addTransaction({
      memberId: memberObj.id,
      date: format(new Date(), 'yyyy-MM-dd'),
      type: 'Transfer',
      source: 'Bank',
      category: 'Share Purchase',
      amount: cost,
      description: `Converted ${cost.toLocaleString()} UGX savings to ${countToBuy} shares for ${memberObj.name}`
    })
    
    await get().loadSaccoData()
    return { success: true }
  },

  updateInvestor: async (id, data) => {
    try {
      if (!id) return { success: false, error: 'Invalid investor ID' }
      const currentInv = await db.saccoInvestors.get(id).catch(() => null)
      const validInvestorType = data.investorType === 'New Farmer' ? 'New Farmer' : 'Money Maker'
      const validPhase = ['Phase 1', 'Phase 2', 'Phase 3'].includes(data.investmentPhase) ? data.investmentPhase : 'Phase 1'

      if (!currentInv) {
        // If it doesn't exist, create it
        const now = new Date().toISOString()
        const newRecord = { 
          id, 
          createdAt: now, 
          ...data, 
          investorType: validInvestorType,
          category: validInvestorType,
          investmentPhase: validPhase 
        }
        if (data.pairedWith) {
          newRecord.programAmount = data.programAmount || 4000000
          const partnerMember = await db.saccoMembers.get(data.pairedWith).catch(() => null)
          newRecord.pairedWithName = partnerMember ? partnerMember.name : ''
        }
        const pAmt = newRecord.programAmount || 8000000
        const paidAmt = Number(newRecord.investmentAmount) || 0
        const isClr = paidAmt >= pAmt
        newRecord.balance = isClr ? 0 : Math.max(0, pAmt - paidAmt)
        newRecord.status = isClr ? 'CLEARED' : 'PENDING'

        await db.saccoInvestors.put(newRecord)
        pushRecordToSupabase('saccoInvestors', newRecord)
        
        // Handle setting pairing on partner too
        if (data.pairedWith) {
          const partnerInv = await db.saccoInvestors.where('memberId').equals(data.pairedWith).first().catch(() => null)
          if (partnerInv) {
            const thisMember = data.memberId ? await db.saccoMembers.get(data.memberId).catch(() => null) : null
            const pPartnerTarget = newRecord.programAmount || 4000000
            const pPartnerPaid = Number(partnerInv.investmentAmount) || 0
            const pPartnerCleared = pPartnerPaid >= pPartnerTarget
            await db.saccoInvestors.update(partnerInv.id, {
              pairedWith: data.memberId,
              pairedWithName: thisMember ? thisMember.name : '',
              programAmount: pPartnerTarget,
              balance: pPartnerCleared ? 0 : Math.max(0, pPartnerTarget - pPartnerPaid),
              status: pPartnerCleared ? 'CLEARED' : 'PENDING'
            })
            const freshPartner = await db.saccoInvestors.get(partnerInv.id).catch(() => null)
            if (freshPartner) pushRecordToSupabase('saccoInvestors', freshPartner)
          }
        }
        await get().loadSaccoData()
        return { success: true }
      }

      const oldPairedWith = currentInv.pairedWith
      const newPairedWith = data.pairedWith // memberId of partner
      const updatedData = { 
        ...data,
        investorType: validInvestorType,
        category: validInvestorType,
        investmentPhase: validPhase
      }

      if (newPairedWith) {
        updatedData.programAmount = data.programAmount || 4000000
        const partnerMember = await db.saccoMembers.get(newPairedWith).catch(() => null)
        updatedData.pairedWithName = partnerMember ? partnerMember.name : ''
      } else {
        updatedData.pairedWithName = ''
        updatedData.pairedWith = ''
      }

      const pAmt = updatedData.programAmount || 8000000
      const paidAmt = Number(updatedData.investmentAmount) || 0
      const isClr = paidAmt >= pAmt
      updatedData.balance = isClr ? 0 : Math.max(0, pAmt - paidAmt)
      updatedData.status = isClr ? 'CLEARED' : 'PENDING'

      await db.saccoInvestors.update(id, updatedData)
      const freshInv = await db.saccoInvestors.get(id).catch(() => null)
      if (freshInv) pushRecordToSupabase('saccoInvestors', freshInv)

      // Synchronize member record's category so investor category changes persist permanently
      const targetMemberId = updatedData.memberId || currentInv.memberId
      if (targetMemberId) {
        const memberRec = await db.saccoMembers.get(targetMemberId).catch(() => null)
        if (memberRec) {
          let memberCats = Array.isArray(memberRec.category) ? [...memberRec.category] : [memberRec.category || 'Member']
          // Remove old investor-type tags but keep non-investor categories (Saving Member, Pioneer, etc.)
          memberCats = memberCats.filter(c => !['Money Maker', 'New Farmer', 'Phase 3'].includes(c))
          // Always keep 'Investor' tag + add the specific investor type
          if (!memberCats.includes('Investor')) memberCats.push('Investor')
          if (!memberCats.includes(validInvestorType)) memberCats.push(validInvestorType)
          await db.saccoMembers.update(targetMemberId, { category: memberCats })
          const freshMember = await db.saccoMembers.get(targetMemberId).catch(() => null)
          if (freshMember) pushRecordToSupabase('saccoMembers', freshMember)
        }
      }

      // Handle partner's record configuration
      if (newPairedWith && newPairedWith !== oldPairedWith) {
        // Unpair old partner
        if (oldPairedWith) {
          const oldPartner = await db.saccoInvestors.where('memberId').equals(oldPairedWith).first().catch(() => null)
          if (oldPartner) {
            const oldTarget = oldPartner.programAmount * 2 || 8000000
            const oldPaid = Number(oldPartner.investmentAmount) || 0
            const oldCleared = oldPaid >= oldTarget
            await db.saccoInvestors.update(oldPartner.id, {
              pairedWith: '',
              pairedWithName: '',
              programAmount: oldTarget,
              balance: oldCleared ? 0 : Math.max(0, oldTarget - oldPaid),
              status: oldCleared ? 'CLEARED' : 'PENDING'
            })
          }
        }

        // Pair new partner
        const newPartner = await db.saccoInvestors.where('memberId').equals(newPairedWith).first().catch(() => null)
        if (newPartner) {
          const thisMember = currentInv.memberId ? await db.saccoMembers.get(currentInv.memberId).catch(() => null) : null
          const partnerTarget = updatedData.programAmount || 4000000
          const partnerPaid = Number(newPartner.investmentAmount) || 0
          const partnerCleared = partnerPaid >= partnerTarget
          await db.saccoInvestors.update(newPartner.id, {
            pairedWith: currentInv.memberId,
            pairedWithName: thisMember ? thisMember.name : '',
            programAmount: partnerTarget,
            balance: partnerCleared ? 0 : Math.max(0, partnerTarget - partnerPaid),
            status: partnerCleared ? 'CLEARED' : 'PENDING'
          })
        }
      } else if (!newPairedWith && oldPairedWith) {
        // Unpair old partner
        const oldPartner = await db.saccoInvestors.where('memberId').equals(oldPairedWith).first().catch(() => null)
        if (oldPartner) {
          const oldTarget = (oldPartner.programAmount || 4000000) * 2
          const oldPaid = Number(oldPartner.investmentAmount) || 0
          const oldCleared = oldPaid >= oldTarget
          await db.saccoInvestors.update(oldPartner.id, {
            pairedWith: '',
            pairedWithName: '',
            programAmount: oldTarget,
            balance: oldCleared ? 0 : Math.max(0, oldTarget - oldPaid),
            status: oldCleared ? 'CLEARED' : 'PENDING'
          })
        }
      }

      await get().loadSaccoData()
      return { success: true }
    } catch (err) {
      console.error('updateInvestor error:', err)
      return { success: false, error: err.message }
    }
  },

  recordInvestorPayment: async (investorId, amountToAdd, details) => {
    const { members, investors } = get()
    const currentInv = investors.find(i => i.id === investorId)
    if (!currentInv) return { success: false, error: 'Investor not found' }

    const isPaired = !!currentInv.pairedWith
    const addedAmount = Number(amountToAdd) || 0
    if (addedAmount <= 0) return { success: true }

    const now = new Date().toISOString()
    const todayStr = format(new Date(), 'yyyy-MM-dd')

    if (isPaired) {
      const halfAmount = addedAmount / 2
      const partnerInv = investors.find(i => i.memberId === currentInv.pairedWith)
      const targetA = currentInv.programAmount || 4000000

      // Update current investor
      const newPaidA = (Number(currentInv.investmentAmount) || 0) + halfAmount
      const isClearedA = newPaidA >= targetA
      await db.saccoInvestors.update(currentInv.id, {
        investmentAmount: newPaidA,
        balance: isClearedA ? 0 : Math.max(0, targetA - newPaidA),
        status: isClearedA ? 'CLEARED' : 'PENDING'
      })
      const freshInvA = await db.saccoInvestors.get(currentInv.id)
      if (freshInvA) pushRecordToSupabase('saccoInvestors', freshInvA)

      // Add transaction for current investor separately under memberId
      const txA = {
        id: crypto.randomUUID(),
        memberId: currentInv.memberId,
        date: todayStr,
        type: 'Income',
        source: details.isBanked ? 'Bank' : details.paymentMethod,
        category: 'Paired Investment',
        amount: halfAmount,
        paymentMethod: details.paymentMethod,
        isBanked: details.isBanked,
        description: `Paired Investment: 50% Share of ${formatUGX(addedAmount)} unit payment (Paired with ${currentInv.pairedWithName || 'Partner'})`
      }
      await db.saccoTransactions.add(txA)
      pushRecordToSupabase('saccoTransactions', txA)

      // Update partner investor
      if (partnerInv) {
        const targetB = partnerInv.programAmount || 4000000
        const newPaidB = (Number(partnerInv.investmentAmount) || 0) + halfAmount
        const isClearedB = newPaidB >= targetB
        await db.saccoInvestors.update(partnerInv.id, {
          investmentAmount: newPaidB,
          balance: isClearedB ? 0 : Math.max(0, targetB - newPaidB),
          status: isClearedB ? 'CLEARED' : 'PENDING'
        })
        const freshInvB = await db.saccoInvestors.get(partnerInv.id)
        if (freshInvB) pushRecordToSupabase('saccoInvestors', freshInvB)

        // Add transaction for partner investor separately under partner's memberId
        const txB = {
          id: crypto.randomUUID(),
          memberId: partnerInv.memberId,
          date: todayStr,
          type: 'Income',
          source: details.isBanked ? 'Bank' : details.paymentMethod,
          category: 'Paired Investment',
          amount: halfAmount,
          paymentMethod: details.paymentMethod,
          isBanked: details.isBanked,
          description: `Paired Investment: 50% Share of ${formatUGX(addedAmount)} unit payment (Paid by ${currentInv.name || 'Partner'})`
        }
        await db.saccoTransactions.add(txB)
        pushRecordToSupabase('saccoTransactions', txB)
      }
    } else {
      const target = currentInv.programAmount || 8000000
      const newPaid = (Number(currentInv.investmentAmount) || 0) + addedAmount
      const isCleared = newPaid >= target
      await db.saccoInvestors.update(currentInv.id, {
        investmentAmount: newPaid,
        balance: isCleared ? 0 : Math.max(0, target - newPaid),
        status: isCleared ? 'CLEARED' : 'PENDING'
      })
      const freshInv = await db.saccoInvestors.get(currentInv.id)
      if (freshInv) pushRecordToSupabase('saccoInvestors', freshInv)

      const tx = {
        id: crypto.randomUUID(),
        memberId: currentInv.memberId,
        date: todayStr,
        type: 'Income',
        source: details.isBanked ? 'Bank' : details.paymentMethod,
        category: 'Investment Deposit',
        amount: addedAmount,
        paymentMethod: details.paymentMethod,
        isBanked: details.isBanked,
        description: `Investment payment for ${currentInv.name}`
      }
      await db.saccoTransactions.add(tx)
      pushRecordToSupabase('saccoTransactions', tx)
    }

    await get().loadSaccoData()
    return { success: true }
  },

  addTransaction: async (tx) => {
    const id = crypto.randomUUID()
    const record = {
      ...tx,
      id,
      amount: Number(tx.amount) || 0,
      createdAt: new Date().toISOString()
    }
    await db.saccoTransactions.add(record)
    pushRecordToSupabase('saccoTransactions', record)
    await get().loadSaccoData()
    return record
  },

  deleteTransaction: async (id) => {
    await db.saccoTransactions.delete(id)
    removeRecordFromSupabase('saccoTransactions', id)
    await get().loadSaccoData()
  },

  getMemberTransactions: (memberId) => {
    return get().transactions
      .filter(t => t.memberId === memberId)
      .sort((a, b) => new Date(b.date) - new Date(a.date))
  },

  importFromExcel: async (rows, financialYear = '2026', sheetName = '') => {
    const now = new Date().toISOString()
    const existingMembers = await db.saccoMembers.toArray()
    
    // We expect the excel file to have specific keys based on the sheet structure
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      
      // ── Name extraction differs per sheet ──────────────────────────────────
      // GENERAL MEMBERSHIP / JUNE MEMBERSHIP: name in "JB'S TEAM..." key
      // PIONEER: name in __EMPTY key, SN/NO in first key
      // PHASE 3:  name in __EMPTY key, NO in first key
      let nameVal
      if (sheetName === 'PIONEER' || sheetName === 'PHASE 3') {
        nameVal = row['__EMPTY']
      } else {
        nameVal = row["JB'S TEAM 100 MODERN FARMERS SACCO FULLY PAID  SACCO MEMBERS."] || row.NAMES || row.Name
      }
      // Skip header/empty rows
      if (!nameVal || typeof nameVal !== 'string') continue
      const cleanedName = cleanName(nameVal)
      if (!cleanedName || cleanedName === 'NAMES' || cleanedName === 'NAME') continue

      const parseNum = (val) => Number(val) || 0

      // ── Category ────────────────────────────────────────────────────────────
      let categoryArray = []
      if (sheetName === 'PHASE 3') {
        // PHASE 3: category is in __EMPTY_1 column
        const cat = (row['__EMPTY_1'] || '').toString().trim()
        categoryArray = cat ? [cat === 'NEW FARMER' ? 'New Farmer' : cat] : ['Investor']
      } else if (sheetName === 'PIONEER') {
        categoryArray = ['Pioneer']
      } else if (row.Category) {
        if (Array.isArray(row.Category)) {
          categoryArray = row.Category
        } else {
          categoryArray = String(row.Category).split(',').map(c => c.trim()).filter(Boolean)
        }
      }
      if (categoryArray.length === 0) {
        categoryArray = ['Saving Member']
      }

      // ── Column layout differs per sheet ──────────────────────────────────
      // GENERAL MEMBERSHIP: __EMPTY=CORRECT_BALANCE, __EMPTY_1=JAN...DEC=__EMPTY_12, TOTAL=__EMPTY_13, SHARES=__EMPTY_14, ADMIN=__EMPTY_15, SAVINGS=__EMPTY_16, MANDATORY=__EMPTY_17, WITHDRAWABLE=__EMPTY_18, REQUESTED=__EMPTY_19, DIFFERENCE=__EMPTY_20, NO_OF_SHARE=__EMPTY_21
      // JUNE MEMBERSHIP:    (no CORRECT_BALANCE col) __EMPTY=JAN...DEC=__EMPTY_11, TOTAL=__EMPTY_12, SHARES=__EMPTY_13, ADMIN=__EMPTY_14, SAVINGS=__EMPTY_15, MANDATORY=__EMPTY_16, WITHDRAWABLE=__EMPTY_17, DIFFERENCE=__EMPTY_18, REQUESTED=__EMPTY_19, NO_OF_SHARE=__EMPTY_20
      // PIONEER:            __EMPTY=NAME, __EMPTY_1=QTR1 (savings), __EMPTY_2=ADMIN FEES, __EMPTY_3=BALANCE
      // PHASE 3:            __EMPTY=NAME, __EMPTY_1=CATEGORY, __EMPTY_2=AMOUNT(program), __EMPTY_3=PAID, __EMPTY_4=BALANCE
      const isJune    = sheetName === 'JUNE MEMBERSHIP'
      const isPioneer = sheetName === 'PIONEER'
      const isPhase3  = sheetName === 'PHASE 3'

      let jan=0, feb=0, mar=0, apr=0, may=0, jun=0, jul=0, aug=0, sep=0, oct=0, nov=0, dec=0
      let total=0, sharesAmt=0, admin=0, savings=0, mandatory=0, withdrawable=0, requested=0, difference=0, noOfShares=0, correctBalance=0

      if (isPioneer) {
        // PIONEER: QTR1 payment is in __EMPTY_1, ADMIN FEES in __EMPTY_2, BALANCE in __EMPTY_3
        savings      = parseNum(row['__EMPTY_1'])   // QTR 1 = savings amount paid
        admin        = parseNum(row['__EMPTY_2'])   // admin fees paid
        total        = savings
        correctBalance = parseNum(row['__EMPTY_3']) // outstanding balance
        noOfShares   = 1
      } else if (isPhase3) {
        // PHASE 3: AMOUNT=program cost, PAID=amount paid, BALANCE=remaining
        sharesAmt    = parseNum(row['__EMPTY_2'])   // program amount
        savings      = parseNum(row['__EMPTY_3'])   // amount paid
        difference   = parseNum(row['__EMPTY_4'])   // balance remaining
        total        = savings
        noOfShares   = 1
      } else if (isJune) {
        jan  = parseNum(row['__EMPTY'])
        feb  = parseNum(row['__EMPTY_1'])
        mar  = parseNum(row['__EMPTY_2'])
        apr  = parseNum(row['__EMPTY_3'])
        may  = parseNum(row['__EMPTY_4'])
        jun  = parseNum(row['__EMPTY_5'])
        jul  = parseNum(row['__EMPTY_6'])
        aug  = parseNum(row['__EMPTY_7'])
        sep  = parseNum(row['__EMPTY_8'])
        oct  = parseNum(row['__EMPTY_9'])
        nov  = parseNum(row['__EMPTY_10'])
        dec  = parseNum(row['__EMPTY_11'])
        total        = parseNum(row['__EMPTY_12'])
        sharesAmt    = parseNum(row['__EMPTY_13'])
        admin        = parseNum(row['__EMPTY_14'])
        savings      = parseNum(row['__EMPTY_15'])
        mandatory    = parseNum(row['__EMPTY_16'])
        withdrawable = parseNum(row['__EMPTY_17'])
        difference   = parseNum(row['__EMPTY_18'])
        requested    = parseNum(row['__EMPTY_19'])
        noOfShares   = parseNum(row['__EMPTY_20'])
        correctBalance = 0
      } else {
        // GENERAL MEMBERSHIP
        correctBalance = parseNum(row['__EMPTY'])
        jan  = parseNum(row['__EMPTY_1'])
        feb  = parseNum(row['__EMPTY_2'])
        mar  = parseNum(row['__EMPTY_3'])
        apr  = parseNum(row['__EMPTY_4'])
        may  = parseNum(row['__EMPTY_5'])
        jun  = parseNum(row['__EMPTY_6'])
        jul  = parseNum(row['__EMPTY_7'])
        aug  = parseNum(row['__EMPTY_8'])
        sep  = parseNum(row['__EMPTY_9'])
        oct  = parseNum(row['__EMPTY_10'])
        nov  = parseNum(row['__EMPTY_11'])
        dec  = parseNum(row['__EMPTY_12'])
        total        = parseNum(row['__EMPTY_13'])
        sharesAmt    = parseNum(row['__EMPTY_14'])
        admin        = parseNum(row['__EMPTY_15'])
        savings      = parseNum(row['__EMPTY_16'])
        mandatory    = parseNum(row['__EMPTY_17'])
        withdrawable = parseNum(row['__EMPTY_18'])
        requested    = parseNum(row['__EMPTY_19'])
        difference   = parseNum(row['__EMPTY_20'])
        noOfShares   = parseNum(row['__EMPTY_21'])
      }

      // Match existing member using fuzzy matching across all sheets to prevent duplicate records
      let existingMember = findMatchingMember(existingMembers, nameVal)
      let memberId

      if (existingMember) {
        memberId = existingMember.id
        // Update member with latest data but keep categories merged
        const existingCats = normalizeCategoryArray(existingMember.category)
        const mergedCats = normalizeCategoryArray([...existingCats, ...categoryArray])
        await db.saccoMembers.update(memberId, {
          correctBalance, total, shares: sharesAmt,
          admin, savings, mandatory, withdrawable, requested, difference, noOfShares,
          category: mergedCats
        })
        existingMember.category = mergedCats

        // Also update the shares table with the correct count from the Excel
        if (noOfShares > 0) {
          const existingShare = await db.saccoShares.where('memberId').equals(memberId).first()
          if (existingShare) {
            await db.saccoShares.update(existingShare.id, { shareCount: Math.max(1, noOfShares) })
          } else {
            await db.saccoShares.add({ id: crypto.randomUUID(), memberId, shareCount: Math.max(1, noOfShares), createdAt: now })
          }
        }
        
        // Also update savings table with the correct amount from the Excel
        const existingSaving = await db.saccoSavings.where('memberId').equals(memberId).first()
        if (existingSaving) {
          await db.saccoSavings.update(existingSaving.id, { savingAmount: savings || existingSaving.savingAmount, updatedAt: now })
        }

        // If category contains Investor or New Farmer (PHASE 3), link/update investor record
        if (categoryArray.includes('Investor') || categoryArray.includes('New Farmer') || isPhase3) {
          const programAmt  = isPhase3 ? sharesAmt : 8000000
          const paidAmt     = isPhase3 ? savings   : 8000000
          const balanceAmt  = isPhase3 ? difference : 0
          const investorType = categoryArray.includes('New Farmer') ? 'New Farmer' : 'Money Maker'
          const moneyMakerPayout = Math.round((programAmt / 8000000) * 350000)
          const isCleared = (balanceAmt === 0 && paidAmt > 0) || paidAmt >= programAmt
          const existingInv = await db.saccoInvestors.where('memberId').equals(memberId).first()
          if (existingInv) {
            await db.saccoInvestors.update(existingInv.id, {
              name: cleanedName,
              category: investorType,
              investorType,
              investmentPhase: 'Phase 3',
              programAmount: programAmt,
              investmentAmount: paidAmt,
              balance: balanceAmt,
              status: isCleared ? 'CLEARED' : 'PENDING'
            })
          } else {
            await db.saccoInvestors.add({
              id: crypto.randomUUID(),
              memberId,
              name: cleanedName,
              category: investorType,
              investorType,
              investmentPhase: 'Phase 3',
              programAmount: programAmt,
              investmentAmount: paidAmt,
              balance: balanceAmt,
              moneyMakerAmount: moneyMakerPayout,
              cowsPerYear: 0,
              status: isCleared ? 'CLEARED' : 'PENDING',
              createdAt: now
            })
          }
        }
      } else {
        // Create new member record
        memberId = crypto.randomUUID()
        const memberRecord = {
          id: memberId,
          name: cleanName(nameVal),
          phone: row.Phone || '',
          nin: row.NIN || '',
          category: categoryArray,
          photo: '',
          correctBalance, jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec,
          total, shares: sharesAmt,
          admin, savings, mandatory, withdrawable, requested, difference, noOfShares,
          sheetSource: sheetName,
          createdAt: now
        }
        await db.saccoMembers.add(memberRecord)
        existingMembers.push(memberRecord)

        // Maintain shares table
        const shareCount = Math.max(1, noOfShares || 1)
        await db.saccoShares.add({ id: crypto.randomUUID(), memberId, shareCount, createdAt: now })

        // Maintain savings table
        await db.saccoSavings.add({ id: crypto.randomUUID(), memberId, savingAmount: total || 0, updatedAt: now })

        // If category contains Investor or New Farmer (PHASE 3)
        if (categoryArray.includes('Investor') || categoryArray.includes('New Farmer')) {
          // For PHASE 3: sharesAmt = program amount, savings = amount paid, difference = balance
          const programAmt  = isPhase3 ? sharesAmt : 8000000
          const paidAmt     = isPhase3 ? savings   : 8000000
          const balanceAmt  = isPhase3 ? difference : 0
          const investorType = categoryArray.includes('New Farmer') ? 'New Farmer' : 'Money Maker'
          const moneyMakerPayout = Math.round((programAmt / 8000000) * 350000)
          const isCleared = balanceAmt === 0 && paidAmt > 0
          await db.saccoInvestors.add({
            id: crypto.randomUUID(), memberId,
            name: cleanedName,
            category: investorType,
            investorType,
            investmentPhase: 'Phase 3',
            programAmount: programAmt,
            investmentAmount: paidAmt,
            balance: balanceAmt,
            moneyMakerAmount: moneyMakerPayout,
            cowsPerYear: 0,
            status: isCleared ? 'CLEARED' : 'PENDING',
            createdAt: now
          })
        }
      }

      // Always write/update the yearly savings entry for this financial year
      const existingYearly = await db.saccoYearlySavings.where({ memberId }).toArray()
      const yearEntry = existingYearly.find(y => String(y.year) === String(financialYear))
      if (yearEntry) {
        await db.saccoYearlySavings.update(yearEntry.id, {
          jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec, total
        })
      } else {
        await db.saccoYearlySavings.add({
          id: crypto.randomUUID(), memberId, year: financialYear,
          jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec, total, createdAt: now
        })
      }
    }

    // After importing all rows, push everything to Supabase so all devices see the new data
    try {
      const { forceUploadSaccoToSupabase } = await import('../services/supabaseSyncEngine')
      await forceUploadSaccoToSupabase()
    } catch (e) {
      console.warn('Post-import Supabase sync failed:', e)
    }
    await get().loadSaccoData()
  },

  getFinancials: () => {
    const { transactions, shares, savings, investors } = get()
    
    let moneyInBank = 0
    let pettyCash = 0
    let totalUsed = 0

    // Get marketing strategy member IDs
    const marketingIds = investors.filter(i => i.marketingStrategy).map(i => i.memberId)

    // Calculations based on transactions
    transactions.forEach(tx => {
      const amt = Number(tx.amount) || 0
      if (tx.type === 'Income') {
        if (tx.source === 'Bank') {
          moneyInBank += amt
        } else if (tx.source === 'Petty Cash') {
          pettyCash += amt
        }
      } else if (tx.type === 'Expense') {
        totalUsed += amt
        if (tx.source === 'Bank') {
          moneyInBank -= amt
        } else if (tx.source === 'Petty Cash') {
          pettyCash -= amt
        }
      } else if (tx.type === 'Transfer') {
        if (tx.source === 'Bank') {
          moneyInBank -= amt
          pettyCash += amt
        } else {
          pettyCash -= amt
          moneyInBank += amt
        }
      }
    })

    // Shares total value: exclude marketing strategy members
    const validShares = shares.filter(s => !marketingIds.includes(s.memberId))
    const totalShares = validShares.reduce((sum, s) => sum + (s.shareCount || 0), 0)
    const totalSharesValue = totalShares * 100000

    // Savings total balance: exclude marketing strategy members
    const validSavings = savings.filter(s => !marketingIds.includes(s.memberId))
    const totalSavings = validSavings.reduce((sum, s) => sum + (s.savingAmount || 0), 0)

    const netBalance = moneyInBank + pettyCash + totalSharesValue + totalSavings

    return {
      moneyInBank: moneyInBank + totalSharesValue + totalSavings, 
      pettyCash,
      totalUsed,
      totalShares,
      totalSharesValue,
      totalSavings,
      netBalance
    }
  },

  exportToExcel: () => {
    const { members } = get()
    
    // Construct the rows array matching exactly the import format
    const rows = members.sort((a,b) => a.name.localeCompare(b.name)).map((m, index) => {
      return {
        "JB'S TEAM 100 MODERN FARMERS SACCO FULLY PAID  SACCO MEMBERS.": m.name,
        "__EMPTY": m.correctBalance || 0,
        "__EMPTY_1": m.jan || 0,
        "__EMPTY_2": m.feb || 0,
        "__EMPTY_3": m.mar || 0,
        "__EMPTY_4": m.apr || 0,
        "__EMPTY_5": m.may || 0,
        "__EMPTY_6": m.jun || 0,
        "__EMPTY_7": m.jul || 0,
        "__EMPTY_8": m.aug || 0,
        "__EMPTY_9": m.sep || 0,
        "__EMPTY_10": m.oct || 0,
        "__EMPTY_11": m.nov || 0,
        "__EMPTY_12": m.dec || 0,
        "__EMPTY_13": m.total || 0,
        "__EMPTY_14": m.shares || 0,
        "__EMPTY_15": m.admin || 0,
        "__EMPTY_16": m.savings || 0,
        "__EMPTY_17": m.mandatory || 0,
        "__EMPTY_18": m.withdrawable || 0,
        "__EMPTY_19": m.requested || 0,
        "__EMPTY_20": m.difference || 0,
        "__EMPTY_21": m.noOfShares || 0
      }
    })

    // Add the header row as the first row in the JSON array to mimic the weird empty header structure
    const headerRow = {
      "JB'S TEAM 100 MODERN FARMERS SACCO FULLY PAID  SACCO MEMBERS.": "NAMES",
      "__EMPTY": "CORRECT BALANCE AS AT 30TH JAN 2026",
      "__EMPTY_1": "JAN",
      "__EMPTY_2": "FEB",
      "__EMPTY_3": "MARCH",
      "__EMPTY_4": "APRIL",
      "__EMPTY_5": "MAY",
      "__EMPTY_6": "JUNE",
      "__EMPTY_7": "JULY",
      "__EMPTY_8": "AUG",
      "__EMPTY_9": "SEP",
      "__EMPTY_10": "OCT",
      "__EMPTY_11": "NOV",
      "__EMPTY_12": "DEC",
      "__EMPTY_13": "TOTAL",
      "__EMPTY_14": "SHARES",
      "__EMPTY_15": "ADMIN",
      "__EMPTY_16": "SAVINGS",
      "__EMPTY_17": "MANDATORY",
      "__EMPTY_18": "WITHDRAWABLE SAVING",
      "__EMPTY_19": "REQUESTED",
      "__EMPTY_20": "DIFFERENCE",
      "__EMPTY_21": "NO OF SHARE"
    }
    
    rows.unshift(headerRow)
    
    return rows
  },

    importInvestmentExcel: async (data) => {
    set({ loading: true })
    const now = new Date().toISOString()

    // 1. Clear old investors table so we only retain the newly uploaded paying investors
    await db.saccoInvestors.clear()
    try {
      const { clearSaccoTable } = await import('../services/supabaseSyncEngine')
      await clearSaccoTable('saccoInvestors')
    } catch (_) {}

    const members = await db.saccoMembers.toArray()
    
    // Skip empty rows and header rows
    const actualData = data.filter(row => {
      const firstCol = String(row['__EMPTY'] || row.Name || row.NAMES || '').trim().toUpperCase()
      return firstCol && firstCol !== 'NAMES' && firstCol !== 'NAME' && !firstCol.includes('FULL PAID')
    })

    for (const row of actualData) {
      const nameVal = String(row['__EMPTY'] || row.Name || row.NAMES || '').trim()
      if (!nameVal) continue

      // Detect investor category/type across all potential columns
      const col1 = String(row['__EMPTY_1'] || '').trim()
      const colCat = String(row.Category || row.CATEGORY || row.Type || row['Investor Type'] || row['INVESTOR TYPE'] || '').trim()
      const isCol1Text = isNaN(Number(col1)) && col1.length > 0
      
      const categoryText = (colCat || (isCol1Text ? col1 : '')).toUpperCase()
      const isNewFarmer = categoryText.includes('FARM') || String(row['__EMPTY_5'] || '').toUpperCase().includes('FARM')
      const investorType = isNewFarmer ? 'New Farmer' : 'Money Maker'

      let programAmt = 8000000
      let paidAmt = 0
      let balanceAmt = 0
      let statusVal = ''

      if (isCol1Text) {
        // Layout: [Name, Category/Type, ProgramAmt, PaidAmt, BalanceAmt, Status]
        programAmt = Number(row['__EMPTY_2'] || row['Program Amount'] || row['AMOUNT']) || 8000000
        paidAmt = Number(row['__EMPTY_3'] || row['Paid'] || row['PAID'] || row['Investment Amount']) || 0
        balanceAmt = Number(row['__EMPTY_4'] || row['Balance'] || row['BALANCE']) || 0
        statusVal = String(row['__EMPTY_5'] || row['Status'] || row['STATUS'] || '').trim()
      } else {
        // Layout: [Name, ProgramAmt, PaidAmt, BalanceAmt, Status]
        programAmt = Number(row['__EMPTY_1'] || row['Program Amount'] || row['AMOUNT']) || 8000000
        paidAmt = Number(row['__EMPTY_2'] || row['Paid'] || row['PAID'] || row['Investment Amount']) || 0
        balanceAmt = Number(row['__EMPTY_3'] || row['Balance'] || row['BALANCE']) || 0
        statusVal = String(row['__EMPTY_4'] || row['Status'] || row['STATUS'] || '').trim()
      }

      // ONLY register investors who have actually paid (investmentAmount > 0)
      if (paidAmt <= 0) continue

      let matchedMember = findMatchingMember(members, nameVal)
      let memberId

      if (!matchedMember) {
        memberId = crypto.randomUUID()
        const memberRecord = {
          id: memberId, name: cleanName(nameVal), phone: '', nin: '', category: ['Saving Member', 'Investor', investorType], photo: '',
          correctBalance: 0, jan: 0, feb: 0, mar: 0, apr: 0, may: 0, jun: 0, jul: 0, aug: 0, sep: 0, oct: 0, nov: 0, dec: 0,
          total: paidAmt, shares: 0, admin: 50000, savings: 0, mandatory: 0, withdrawable: 0, requested: 0, difference: 0, noOfShares: 1,
          createdAt: now
        }
        await db.saccoMembers.add(memberRecord)
        members.push(memberRecord)
        await db.saccoShares.add({ id: crypto.randomUUID(), memberId, shareCount: 1, createdAt: now })
        await db.saccoSavings.add({ id: crypto.randomUUID(), memberId, savingAmount: 0, updatedAt: now })
      } else {
        memberId = matchedMember.id
        const existingCats = Array.isArray(matchedMember.category) ? matchedMember.category : [matchedMember.category || 'Saving Member']
        const updatedCats = Array.from(new Set(['Saving Member', ...existingCats, 'Investor', investorType]))
        await db.saccoMembers.update(memberId, { category: updatedCats })
      }

      const isCleared = (balanceAmt === 0 && paidAmt > 0) || paidAmt >= (programAmt || 8000000)
      await db.saccoInvestors.add({
        id: crypto.randomUUID(),
        memberId,
        name: cleanName(nameVal),
        category: investorType,
        investorType,
        investmentPhase: 'Phase 1 & 2',
        marketingStrategy: false,
        investmentAmount: paidAmt,
        programAmount: programAmt || 8000000,
        balance: isCleared ? 0 : (balanceAmt || Math.max(0, (programAmt || 8000000) - paidAmt)),
        status: isCleared ? 'CLEARED' : (statusVal || 'PENDING'),
        moneyMakerAmount: Math.round(((programAmt || 8000000) / 8000000) * 350000),
        cowsPerYear: 0,
        createdAt: now
      })
    }

    // Auto-sync the clean investor list to Supabase
    try {
      const { forceUploadSaccoToSupabase } = await import('../services/supabaseSyncEngine')
      await forceUploadSaccoToSupabase()
    } catch (e) {
      console.warn('Post investor import Supabase sync failed:', e)
    }

    await get().loadSaccoData()
  }
,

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
    
    // Support all 3 categories: Money Maker, New Farmer, Money & Farmer
    let category = data.category || data.investorType || 'Money Maker'
    const isMoneyMaker = category.toLowerCase().includes('money')
    const isNewFarmer = category.toLowerCase().includes('farmer')
    if (isMoneyMaker && isNewFarmer) {
      category = 'Money & Farmer'
    } else if (isNewFarmer) {
      category = 'New Farmer'
    } else {
      category = 'Money Maker'
    }
    const investorType = category

    const cowsPerYear = data.cowsPerYear !== undefined ? Number(data.cowsPerYear) : (isNewFarmer ? (Math.round(programAmt / 8000000) || 1) : 0)
    const moneyMakerAmount = data.moneyMakerAmount !== undefined ? Number(data.moneyMakerAmount) : (isMoneyMaker ? 1 : 0)

    // Identify member in Year 1 or Year 2 using 2 familiar names!
    const subNames = name.includes('&') ? name.split('&').map(s => s.trim()) : [name]
    let member = get().members.find(m => {
      if (cleanName(m.name).toLowerCase() === name.toLowerCase()) return true
      return subNames.some(part => matchTwoFamiliarNames(part, m.name))
    })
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
      await db.saccoMembers.add(newMem)
      pushRecordToSupabase('saccoMembers', newMem)
      await db.saccoShares.add({ id: crypto.randomUUID(), memberId, shareCount: 0, createdAt: now })
      await db.saccoSavings.add({ id: crypto.randomUUID(), memberId, savingAmount: 0, updatedAt: now })
    } else {
      let cats = normalizeCategoryArray(member.category).filter(c => c !== 'Money Maker' && c !== 'New Farmer' && c !== 'Money & Farmer')
      if (!cats.includes('Investor')) cats.push('Investor')
      cats.push(investorType)
      await db.saccoMembers.update(member.id, { category: cats })
      pushRecordToSupabase('saccoMembers', { ...member, category: cats })
    }

    const invRecord = {
      id,
      memberId,
      name,
      category,
      investorType,
      investmentPhase: data.investmentPhase || 'Phase 3',
      marketingStrategy: false,
      investmentAmount: paidAmt,
      programAmount: programAmt,
      balance: balanceAmt,
      status: isCleared ? 'CLEARED' : 'PENDING',
      moneyMakerAmount,
      cowsPerYear,
      no: data.no || (get().investors.length + 1),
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
    
    let category = data.category || data.investorType || existing.category || existing.investorType || 'Money Maker'
    const isMoneyMaker = category.toLowerCase().includes('money')
    const isNewFarmer = category.toLowerCase().includes('farmer')
    if (isMoneyMaker && isNewFarmer) {
      category = 'Money & Farmer'
    } else if (isNewFarmer) {
      category = 'New Farmer'
    } else {
      category = 'Money Maker'
    }
    const investorType = category

    const cowsPerYear = data.cowsPerYear !== undefined ? Number(data.cowsPerYear) : (existing.cowsPerYear !== undefined ? Number(existing.cowsPerYear) : (isNewFarmer ? (Math.round(programAmt / 8000000) || 1) : 0))
    const moneyMakerAmount = data.moneyMakerAmount !== undefined ? Number(data.moneyMakerAmount) : (existing.moneyMakerAmount !== undefined ? Number(existing.moneyMakerAmount) : (isMoneyMaker ? 1 : 0))

    const updated = {
      ...existing,
      ...data,
      name,
      investorType,
      category,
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
        let cats = normalizeCategoryArray(member.category).filter(c => c !== 'Money Maker' && c !== 'New Farmer' && c !== 'Money & Farmer')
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
    const current = existing.category || existing.investorType || 'Money Maker'
    let newType = 'Money Maker'
    if (current === 'Money Maker') newType = 'New Farmer'
    else if (current === 'New Farmer') newType = 'Money & Farmer'
    else newType = 'Money Maker'

    const programAmt = Number(existing.programAmount) || 8000000
    const isMoneyMaker = newType.toLowerCase().includes('money')
    const isNewFarmer = newType.toLowerCase().includes('farmer')
    const cowsPerYear = isNewFarmer ? (Math.round(programAmt / 8000000) || 1) : 0
    const moneyMakerAmount = isMoneyMaker ? 1 : 0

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
        let cats = normalizeCategoryArray(member.category).filter(c => c !== 'Money Maker' && c !== 'New Farmer' && c !== 'Money & Farmer')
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

  restoreCleanDatabase: async () => {
    set({ loading: true })
    try {
      const { fetchAllSaccoFromSupabase, forceUploadSaccoToSupabase } = await import('../services/supabaseSyncEngine')
      const localCount = await db.saccoMembers.count()
      if (localCount > 0) {
        await forceUploadSaccoToSupabase()
      }
      await fetchAllSaccoFromSupabase()
      await get().loadSaccoData()
      console.log('✅ Local database synced with cloud state!')
      return { success: true }
    } catch (e) {
      console.error('Sync error:', e)
      return { success: false, error: e.message }
    } finally {
      set({ loading: false })
    }
  },

  syncWithCloud: async () => {
    set({ loading: true })
    try {
      const { fetchAllSaccoFromSupabase, forceUploadSaccoToSupabase } = await import('../services/supabaseSyncEngine')
      const localCount = await db.saccoMembers.count()
      if (localCount > 0) {
        await forceUploadSaccoToSupabase()
      }
      await fetchAllSaccoFromSupabase()
      await get().loadSaccoData()
      return { success: true }
    } catch (e) {
      console.error('Sync error:', e)
      return { success: false, error: e.message }
    } finally {
      set({ loading: false })
    }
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

    const parseUnits = (val) => {
      if (typeof val === 'number') return isNaN(val) ? 0 : val
      if (!val || val === '-' || val === '—') return 0
      const n = parseInt(String(val).replace(/[^0-9]/g, ''), 10)
      return isNaN(n) ? 0 : n
    }

    const normalizeInvestorCategory = (rawCat) => {
      const s = String(rawCat || '').trim().toUpperCase()
      if (s.includes('MONEY') && s.includes('FARM')) return 'Money & Farmer'
      if (s.includes('FARM')) return 'New Farmer'
      return 'Money Maker'
    }

    let year1Count = 0
    let year2Count = 0
    let investorCount = 0

    // Load existing members & investors from database to deduplicate against
    const existingMembers = await db.saccoMembers.toArray()
    const existingInvestors = await db.saccoInvestors.toArray()

    const membersToPutMap = new Map()
    const sharesToPut = []
    const savingsToPut = []
    const yearlyToPut = []
    const investorsToPut = []
    const transactionsToPut = []

    // Helper to detect sheet type reliably
    const detectSheet = (rawRows) => {
      if (!rawRows || rawRows.length < 2) return null
      const title = (rawRows[0] || []).map(c => String(c).trim().toUpperCase()).join(' ')
      
      let headerIdx = -1
      for (let r = 0; r < Math.min(5, rawRows.length); r++) {
        const rowStr = (rawRows[r] || []).map(c => String(c).trim().toUpperCase())
        const hasName = rowStr.includes('NAMES') || rowStr.includes('NAME')
        const hasNo = rowStr.includes('NO') || rowStr.includes('NO.') || rowStr.includes('#')
        const hasCat = rowStr.includes('CATEGORY')
        const hasJan = rowStr.includes('JAN')
        const hasBal = rowStr.some(c => c.includes('CORRECT BALANCE'))
        if ((hasName || hasNo) && (hasJan || hasCat || hasBal)) {
          headerIdx = r
          break
        }
      }
      if (headerIdx === -1) headerIdx = 1

      const headers = (rawRows[headerIdx] || []).map(h => String(h).trim().toUpperCase())

      if (headers.includes('CATEGORY') || headers.includes('MM') || headers.includes('NF') || title.includes('INVESTMENT CLUB') || title.includes('PHASE THREE')) {
        return { type: 'investors', headerIdx, headers }
      }
      if (headers.some(h => h.includes('CORRECT BALANCE')) || title.includes('FULLY PAID') || title.includes('YEAR 1')) {
        return { type: 'year1', headerIdx, headers }
      }
      if (headers.includes('JAN') || title.includes('JUNE 26') || title.includes('YEAR 2')) {
        return { type: 'year2', headerIdx, headers }
      }
      return null
    }

    for (const sheetName of wb.SheetNames) {
      const ws = wb.Sheets[sheetName]
      if (!ws) continue
      const rawRows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' })
      if (!rawRows || rawRows.length < 2) continue

      const detected = detectSheet(rawRows)
      if (!detected) continue

      let mode = targetMode
      if (targetMode === 'auto') {
        mode = detected.type
      } else {
        // In explicit mode, only process the matching sheet type
        if (targetMode === 'year1' && detected.type !== 'year1') continue
        if (targetMode === 'year2' && detected.type !== 'year2') continue
        if (targetMode === 'investors' && detected.type !== 'investors') continue
      }

      const { headerIdx, headers } = detected

      // =========================================================================
      // 1. PARSE FINANCIAL YEAR 1 (Strictly 321 members, exact columns)
      // =========================================================================
      if (mode === 'year1') {
        const exact = (name) => headers.findIndex(h => h === name)
        const inc = (kw) => headers.findIndex(h => h.includes(kw))

        const nameCol = exact('NAMES') !== -1 ? exact('NAMES') : (exact('NAME') !== -1 ? exact('NAME') : 1)
        const balCol = inc('CORRECT BALANCE') !== -1 ? inc('CORRECT BALANCE') : 2
        const janCol = exact('JAN') !== -1 ? exact('JAN') : 3
        const febCol = exact('FEB') !== -1 ? exact('FEB') : 4
        const marCol = exact('MARCH') !== -1 ? exact('MARCH') : (exact('MAR') !== -1 ? exact('MAR') : 5)
        const aprCol = exact('APRIL') !== -1 ? exact('APRIL') : (exact('APR') !== -1 ? exact('APR') : 6)
        const mayCol = exact('MAY') !== -1 ? exact('MAY') : 7
        const junCol = exact('JUNE') !== -1 ? exact('JUNE') : (exact('JUN') !== -1 ? exact('JUN') : 8)
        const julCol = exact('JULY') !== -1 ? exact('JULY') : (exact('JUL') !== -1 ? exact('JUL') : 9)
        const augCol = exact('AUG') !== -1 ? exact('AUG') : 10
        const sepCol = exact('SEP') !== -1 ? exact('SEP') : 11
        const octCol = exact('OCT') !== -1 ? exact('OCT') : 12
        const novCol = exact('NOV') !== -1 ? exact('NOV') : 13
        const decCol = exact('DEC') !== -1 ? exact('DEC') : 14
        const totalCol = exact('TOTAL') !== -1 ? exact('TOTAL') : 15
        const sharesCol = exact('SHARES') !== -1 ? exact('SHARES') : 16
        const adminCol = exact('ADMIN') !== -1 ? exact('ADMIN') : 17
        const savingsCol = exact('SAVINGS') !== -1 ? exact('SAVINGS') : 18
        const mandCol = exact('MANDATORY') !== -1 ? exact('MANDATORY') : 19
        const withCol = inc('WITHDRAW') !== -1 ? inc('WITHDRAW') : 20
        const reqCol = inc('REQUEST') !== -1 ? inc('REQUEST') : 21
        const diffCol = exact('DIFFERENCE') !== -1 ? exact('DIFFERENCE') : 22
        const noSharesCol = inc('NO OF SHARE') !== -1 ? inc('NO OF SHARE') : 23

        for (let r = headerIdx + 1; r < rawRows.length; r++) {
          const row = rawRows[r]
          if (!row) continue
          const rawName = cleanName(row[nameCol])
          if (!rawName || rawName.toUpperCase().includes('TOTAL')) continue

          const correctBalance = parseAmount(row[balCol])
          const jan = parseAmount(row[janCol]); const feb = parseAmount(row[febCol]); const mar = parseAmount(row[marCol])
          const apr = parseAmount(row[aprCol]); const may = parseAmount(row[mayCol]); const jun = parseAmount(row[junCol])
          const jul = parseAmount(row[julCol]); const aug = parseAmount(row[augCol]); const sep = parseAmount(row[sepCol])
          const oct = parseAmount(row[octCol]); const nov = parseAmount(row[novCol]); const dec = parseAmount(row[decCol])
          const sharesAmt = parseAmount(row[sharesCol])
          const admin = parseAmount(row[adminCol])
          const savings = parseAmount(row[savingsCol])
          const total = row[totalCol] !== '' && row[totalCol] !== undefined
            ? parseAmount(row[totalCol])
            : ((correctBalance + jan + feb + mar + apr + may + jun + jul + aug + sep + oct + nov + dec) || (sharesAmt + admin + savings))
          const mandatory = parseAmount(row[mandCol])
          const withdrawable = parseAmount(row[withCol])
          const requested = parseAmount(row[reqCol])
          const difference = parseAmount(row[diffCol])
          const noOfShares = row[noSharesCol] !== '' && row[noSharesCol] !== undefined ? parseAmount(row[noSharesCol]) : (sharesAmt > 0 ? Math.floor(sharesAmt / 100000) : 0)
          const fileNo = Number(row[0]) || (r - headerIdx)

          // Reuse existing Year 1 member id if re-importing
          let member = existingMembers.find(m => m.sheetSource === 'Financial Year 1' && (cleanName(m.name).toUpperCase() === rawName.toUpperCase() || getSortedWords(m.name) === getSortedWords(rawName)))
          const memberId = member ? member.id : crypto.randomUUID()

          // Check if matches an investor via 2 familiar names
          const sub = rawName.includes('&') ? rawName.split('&').map(s => s.trim()) : [rawName]
          const matchedInv = existingInvestors.find(i => sub.some(p => matchTwoFamiliarNames(p, i.name)))
          const cats = ['Saving Member']
          if (matchedInv) {
            cats.push(matchedInv.category || matchedInv.investorType || 'Money Maker')
          }

          const memberRec = {
            id: memberId,
            name: rawName,
            phone: member?.phone || '',
            nin: member?.nin || '',
            category: cats,
            photo: member?.photo || '',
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
            no: fileNo,
            sheetSource: 'Financial Year 1',
            createdAt: member?.createdAt || now
          }

          membersToPutMap.set(memberId, memberRec)
          sharesToPut.push({ id: crypto.randomUUID(), memberId, shareCount: noOfShares, createdAt: now })
          savingsToPut.push({ id: crypto.randomUUID(), memberId, savingAmount: savings || total, updatedAt: now })
          yearlyToPut.push({ id: crypto.randomUUID(), memberId, year: '2026', jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec, total, createdAt: now })
          year1Count++

          // Generate transaction history for this Year 1 member
          if (total > 0) {
            transactionsToPut.push({
              id: crypto.randomUUID(),
              memberId,
              date: '2026-01-30',
              type: 'Income',
              source: 'Import',
              category: 'Year 1 Contribution',
              amount: total,
              description: `Financial Year 1 imported contribution for ${rawName}`,
              paymentMethod: 'Bank/Cash',
              isBanked: true,
              createdAt: now
            })
          }
        }
      }

      // =========================================================================
      // 2. PARSE FINANCIAL YEAR 2 (Strictly 200 members, exact columns)
      // =========================================================================
      else if (mode === 'year2') {
        const exact = (name) => headers.findIndex(h => h === name)
        const inc = (kw) => headers.findIndex(h => h.includes(kw))

        const nameCol = exact('NAMES') !== -1 ? exact('NAMES') : (exact('NAME') !== -1 ? exact('NAME') : 1)
        const janCol = exact('JAN') !== -1 ? exact('JAN') : 2
        const febCol = exact('FEB') !== -1 ? exact('FEB') : 3
        const marCol = exact('MARCH') !== -1 ? exact('MARCH') : (exact('MAR') !== -1 ? exact('MAR') : 4)
        const aprCol = exact('APRIL') !== -1 ? exact('APRIL') : (exact('APR') !== -1 ? exact('APR') : 5)
        const mayCol = exact('MAY') !== -1 ? exact('MAY') : 6
        const junCol = exact('JUNE') !== -1 ? exact('JUNE') : (exact('JUN') !== -1 ? exact('JUN') : 7)
        const julCol = exact('JULY') !== -1 ? exact('JULY') : (exact('JUL') !== -1 ? exact('JUL') : 8)
        const augCol = exact('AUG') !== -1 ? exact('AUG') : 9
        const sepCol = exact('SEP') !== -1 ? exact('SEP') : 10
        const octCol = exact('OCT') !== -1 ? exact('OCT') : 11
        const novCol = exact('NOV') !== -1 ? exact('NOV') : 12
        const decCol = exact('DEC') !== -1 ? exact('DEC') : 13
        const totalCol = exact('TOTAL') !== -1 ? exact('TOTAL') : 14
        const sharesCol = exact('SHARES') !== -1 ? exact('SHARES') : 15
        const adminCol = exact('ADMIN') !== -1 ? exact('ADMIN') : 16
        const savingsCol = exact('SAVINGS') !== -1 ? exact('SAVINGS') : 17
        const mandCol = exact('MANDATORY') !== -1 ? exact('MANDATORY') : 18
        const withCol = inc('WITHDRAW') !== -1 ? inc('WITHDRAW') : 19
        const diffCol = exact('DIFFERENCE') !== -1 ? exact('DIFFERENCE') : 20
        const reqCol = inc('REQUEST') !== -1 ? inc('REQUEST') : 21
        const noSharesCol = inc('NO OF SHARE') !== -1 ? inc('NO OF SHARE') : 22

        for (let r = headerIdx + 1; r < rawRows.length; r++) {
          const row = rawRows[r]
          if (!row) continue
          const rawName = cleanName(row[nameCol])
          if (!rawName || rawName === '=' || rawName.toUpperCase().includes('TOTAL') || String(row[0]).toUpperCase().includes('TOTAL')) continue

          const jan = parseAmount(row[janCol]); const feb = parseAmount(row[febCol]); const mar = parseAmount(row[marCol])
          const apr = parseAmount(row[aprCol]); const may = parseAmount(row[mayCol]); const jun = parseAmount(row[junCol])
          const jul = parseAmount(row[julCol]); const aug = parseAmount(row[augCol]); const sep = parseAmount(row[sepCol])
          const oct = parseAmount(row[octCol]); const nov = parseAmount(row[novCol]); const dec = parseAmount(row[decCol])
          const sharesAmt = parseAmount(row[sharesCol])
          const admin = parseAmount(row[adminCol])
          const savings = parseAmount(row[savingsCol])
          const total = row[totalCol] !== '' && row[totalCol] !== undefined
            ? parseAmount(row[totalCol])
            : ((jan + feb + mar + apr + may + jun + jul + aug + sep + oct + nov + dec) || (sharesAmt + admin + savings))
          const mandatory = parseAmount(row[mandCol])
          const withdrawable = parseAmount(row[withCol])
          const difference = parseAmount(row[diffCol])
          const requested = parseAmount(row[reqCol])
          const noOfShares = row[noSharesCol] !== '' && row[noSharesCol] !== undefined ? parseAmount(row[noSharesCol]) : (sharesAmt > 0 ? Math.floor(sharesAmt / 100000) : 0)
          const fileNo = Number(row[0]) || (r - headerIdx)

          // Reuse existing Year 2 member id if re-importing
          let member = existingMembers.find(m => m.sheetSource === 'Financial Year 2' && (cleanName(m.name).toUpperCase() === rawName.toUpperCase() || getSortedWords(m.name) === getSortedWords(rawName)))
          const memberId = member ? member.id : crypto.randomUUID()

          // Check if matches an investor via 2 familiar names
          const sub = rawName.includes('&') ? rawName.split('&').map(s => s.trim()) : [rawName]
          const matchedInv = existingInvestors.find(i => sub.some(p => matchTwoFamiliarNames(p, i.name)))
          const cats = ['Saving Member']
          if (matchedInv) {
            cats.push(matchedInv.category || matchedInv.investorType || 'Money Maker')
          }

          const memberRec = {
            id: memberId,
            name: rawName,
            phone: member?.phone || '',
            nin: member?.nin || '',
            category: cats,
            photo: member?.photo || '',
            correctBalance: 0,
            jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec,
            total,
            shares: sharesAmt,
            admin,
            savings,
            mandatory,
            withdrawable,
            difference,
            requested,
            noOfShares,
            no: fileNo,
            sheetSource: 'Financial Year 2',
            createdAt: member?.createdAt || now
          }

          membersToPutMap.set(memberId, memberRec)
          sharesToPut.push({ id: crypto.randomUUID(), memberId, shareCount: noOfShares, createdAt: now })
          savingsToPut.push({ id: crypto.randomUUID(), memberId, savingAmount: savings || total, updatedAt: now })
          yearlyToPut.push({ id: crypto.randomUUID(), memberId, year: '2026-2027', jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec, total, createdAt: now })
          year2Count++

          // Generate transaction history for this Year 2 member
          if (total > 0) {
            transactionsToPut.push({
              id: crypto.randomUUID(),
              memberId,
              date: '2026-06-26',
              type: 'Income',
              source: 'Import',
              category: 'Year 2 Contribution',
              amount: total,
              description: `Financial Year 2 imported contribution for ${rawName}`,
              paymentMethod: 'Bank/Cash',
              isBanked: true,
              createdAt: now
            })
          }
        }
      }

      // =========================================================================
      // 3. PARSE INVESTMENT CLUB (Strictly 78 investors, exact categories)
      // =========================================================================
      else if (mode === 'investors') {
        const exact = (name) => headers.findIndex(h => h === name)
        const inc = (kw) => headers.findIndex(h => h.includes(kw))

        const noCol = exact('NO') !== -1 ? exact('NO') : (exact('#') !== -1 ? exact('#') : 0)
        const nameCol = exact('NAME') !== -1 ? exact('NAME') : (exact('NAMES') !== -1 ? exact('NAMES') : 1)
        const catCol = exact('CATEGORY') !== -1 ? exact('CATEGORY') : 2
        const progCol = exact('AMOUNT') !== -1 ? exact('AMOUNT') : (inc('PROG') !== -1 ? inc('PROG') : 3)
        const paidCol = exact('PAID') !== -1 ? exact('PAID') : (inc('INVEST') !== -1 ? inc('INVEST') : 4)
        const balCol = inc('BAL') !== -1 ? inc('BAL') : 5
        const mmCol = exact('MM') !== -1 ? exact('MM') : 6
        const nfCol = exact('NF') !== -1 ? exact('NF') : 7

        for (let r = headerIdx + 1; r < rawRows.length; r++) {
          const row = rawRows[r]
          if (!row) continue
          const rawName = cleanName(row[nameCol])
          if (!rawName || rawName.toUpperCase().includes('TOTAL')) continue

          const category = normalizeInvestorCategory(row[catCol])
          const programAmount = parseAmount(row[progCol])
          const investmentAmount = parseAmount(row[paidCol])
          const balance = parseAmount(row[balCol])
          const moneyMakerAmount = parseUnits(row[mmCol])
          const cowsPerYear = parseUnits(row[nfCol])
          const status = (balance === 0 && investmentAmount > 0) ? 'CLEARED' : 'PENDING'
          const fileNo = Number(row[noCol]) || (r - headerIdx)

          // Link to member if exists via 2 familiar names
          const subNames = rawName.includes('&') ? rawName.split('&').map(s => s.trim()) : [rawName]
          const matchedMember = existingMembers.find(m => subNames.some(p => matchTwoFamiliarNames(p, m.name)))
          const memberId = matchedMember ? matchedMember.id : ''

          // Reuse existing investor id if re-importing
          const existingInv = existingInvestors.find(i => (cleanName(i.name).toUpperCase() === rawName.toUpperCase()) || (i.no && Number(i.no) === fileNo))
          const invId = existingInv ? existingInv.id : crypto.randomUUID()

          investorsToPut.push({
            id: invId,
            memberId,
            name: rawName,
            category,
            investorType: category,
            investmentPhase: 'Phase 3',
            marketingStrategy: false,
            programAmount,
            investmentAmount,
            balance,
            status,
            moneyMakerAmount,
            cowsPerYear,
            no: fileNo,
            createdAt: existingInv?.createdAt || now
          })
          investorCount++

          // Generate transaction history for this investor
          if (investmentAmount > 0) {
            transactionsToPut.push({
              id: crypto.randomUUID(),
              memberId,
              date: '2026-02-01',
              type: 'Income',
              source: 'Import',
              category: 'Investment Club',
              amount: investmentAmount,
              description: `JBS Investment Club payment - ${category} - ${rawName}`,
              paymentMethod: 'Bank',
              isBanked: true,
              createdAt: now
            })
          }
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

    // Clear existing import-generated transactions for categories being re-imported, then insert fresh ones
    if (transactionsToPut.length > 0) {
      const importCategories = [...new Set(transactionsToPut.map(t => t.category))]
      const existingImportTxs = await db.saccoTransactions.where('source').equals('Import').toArray()
      const toDelete = existingImportTxs.filter(t => importCategories.includes(t.category)).map(t => t.id)
      if (toDelete.length > 0) {
        await db.saccoTransactions.bulkDelete(toDelete)
      }
      await db.saccoTransactions.bulkPut(transactionsToPut)
    }

    // 2. Immediately refresh UI store so user sees data in real time
    await get().loadSaccoData()
    set({ loading: false })

    // 3. Fast non-blocking cloud push for ONLY the imported delta
    ;(async () => {
      try {
        const { supabase } = await import('../services/supabaseClient')
        const { sanitizeForSupabase } = await import('../services/supabaseSyncEngine')
        if (membersToPut.length > 0) {
          const clean = membersToPut.map(m => sanitizeForSupabase('saccoMembers', m))
          for (let i = 0; i < clean.length; i += 300) {
            await supabase.from('saccoMembers').upsert(clean.slice(i, i + 300), { onConflict: 'id' })
          }
        }
        if (sharesToPut.length > 0) {
          const clean = sharesToPut.map(s => sanitizeForSupabase('saccoShares', s))
          for (let i = 0; i < clean.length; i += 300) {
            await supabase.from('saccoShares').upsert(clean.slice(i, i + 300), { onConflict: 'id' })
          }
        }
        if (savingsToPut.length > 0) {
          const clean = savingsToPut.map(s => sanitizeForSupabase('saccoSavings', s))
          for (let i = 0; i < clean.length; i += 300) {
            await supabase.from('saccoSavings').upsert(clean.slice(i, i + 300), { onConflict: 'id' })
          }
        }
        if (yearlyToPut.length > 0) {
          const clean = yearlyToPut.map(y => sanitizeForSupabase('saccoYearlySavings', y))
          for (let i = 0; i < clean.length; i += 300) {
            await supabase.from('saccoYearlySavings').upsert(clean.slice(i, i + 300), { onConflict: 'id' })
          }
        }
        if (investorsToPut.length > 0) {
          const clean = investorsToPut.map(inv => sanitizeForSupabase('saccoInvestors', inv))
          for (let i = 0; i < clean.length; i += 300) {
            await supabase.from('saccoInvestors').upsert(clean.slice(i, i + 300), { onConflict: 'id' })
          }
        }
        if (transactionsToPut.length > 0) {
          const clean = transactionsToPut.map(tx => sanitizeForSupabase('saccoTransactions', tx))
          for (let i = 0; i < clean.length; i += 300) {
            await supabase.from('saccoTransactions').upsert(clean.slice(i, i + 300), { onConflict: 'id' })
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
  }
}))