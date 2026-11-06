const fs = require('fs');

let content = fs.readFileSync('src/store/useFinanceStore.js', 'utf8');

// Replace pushFinanceToSupabase
content = content.replace(
`async function pushFinanceToSupabase(record) {
  try {
    const { upsertSaccoRecord } = await import('../services/supabaseSyncEngine')
    await upsertSaccoRecord('finances', record)
  } catch (_) {}
}`,
`async function pushFinanceToSupabase(record) {
  try {
    const { upsertSaccoRecord } = await import('../services/supabaseSyncEngine')
    await upsertSaccoRecord('finances', record)
  } catch (err) {
    console.warn('pushFinanceToSupabase error:', err)
  }
}`
);

// Replace loadTransactions
const oldLoadRegex = /loadTransactions:\s*async\s*\(\)\s*=>\s*\{[\s\S]*?fetchAllSaccoFromSupabase\(\)\s*\}[\s\S]*?\},/;
const newLoad = `loadTransactions: async (syncCloud = false) => {
    set({ loading: true })

    const rawTxs = await db.finances.toArray()
    const transactions = rawTxs.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''))
    set({ transactions, loading: false })

    if ((rawTxs.length === 0 || syncCloud) && navigator.onLine) {
      try {
        const { fetchAllSaccoFromSupabase } = await import('../services/supabaseSyncEngine')
        await fetchAllSaccoFromSupabase()
        const fresh = await db.finances.toArray()
        set({ transactions: fresh.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || '')) })
      } catch (_) {}
    }
  },`;

content = content.replace(oldLoadRegex, newLoad);

// Make pushFinanceToSupabase awaited in addTransaction and updateTransaction
content = content.replace('pushFinanceToSupabase(tx)\r\n    return tx', 'await pushFinanceToSupabase(tx)\r\n    return tx');
content = content.replace('pushFinanceToSupabase(tx)\n    return tx', 'await pushFinanceToSupabase(tx)\n    return tx');
content = content.replace('// Sync to Supabase\r\n    pushFinanceToSupabase(tx)', '// Sync to Supabase\r\n    await pushFinanceToSupabase(tx)');
content = content.replace('// Sync to Supabase\n    pushFinanceToSupabase(tx)', '// Sync to Supabase\n    await pushFinanceToSupabase(tx)');

fs.writeFileSync('src/store/useFinanceStore.js', content, 'utf8');
console.log('useFinanceStore.js updated successfully!');

