const fs = require('fs');
const file = 'c:/Users/israe/Documents/Jbs-Farm/src/store/useSaccoStore.js';
let content = fs.readFileSync(file, 'utf8');

const target = `  deleteTransaction: async (id) => {
    await db.saccoTransactions.delete(id)
    removeRecordFromSupabase('saccoTransactions', id)
    await get().loadSaccoData()
  },`;

const addition = `  deleteTransaction: async (id) => {
    await db.saccoTransactions.delete(id)
    removeRecordFromSupabase('saccoTransactions', id)
    await get().loadSaccoData()
  },

  updateTransaction: async (id, data) => {
    const existing = await db.saccoTransactions.get(id)
    if (!existing) return
    const updated = { ...existing, ...data }
    await db.saccoTransactions.update(id, data)
    pushRecordToSupabase('saccoTransactions', updated)
    await get().loadSaccoData()
    return updated
  },

  toggleBankedStatus: async (id) => {
    const existing = await db.saccoTransactions.get(id)
    if (!existing) return
    const newStatus = !existing.isBanked
    await db.saccoTransactions.update(id, { isBanked: newStatus })
    const updated = { ...existing, isBanked: newStatus }
    pushRecordToSupabase('saccoTransactions', updated)
    await get().loadSaccoData()
    return updated
  },

  bankAirtelTransactions: async () => {
    const allTxs = await db.saccoTransactions.toArray()
    const pendingAirtel = allTxs.filter(t => (t.paymentMethod === 'Airtel MM' || t.paymentMethod === 'Airtel') && !t.isBanked)
    for (const tx of pendingAirtel) {
      await db.saccoTransactions.update(tx.id, { isBanked: true })
      pushRecordToSupabase('saccoTransactions', { ...tx, isBanked: true })
    }
    await get().loadSaccoData()
    return pendingAirtel.length
  },`;

if (content.includes(target) && !content.includes('toggleBankedStatus:')) {
  content = content.replace(target, addition);
  fs.writeFileSync(file, content, 'utf8');
  console.log('useSaccoStore updated with updateTransaction, toggleBankedStatus, and bankAirtelTransactions!');
} else {
  console.log('Skipped or already present.');
}

