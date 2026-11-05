const fs = require('fs');
let code = fs.readFileSync('src/store/useSaccoStore.js', 'utf8');

// 1. Add seedData import at top if not present
if (!code.includes("import seedData from '../db/sacco_seed.json'")) {
  code = `import seedData from '../db/sacco_seed.json'\n` + code;
}

// 2. In loadSaccoData, if members is empty, populate from seedData
const loadStartTarget = `  loadSaccoData: async () => {
    set({ loading: true })
    let [members, shares, investors, transactions, savings, yearlySavings] = await Promise.all([
      db.saccoMembers.toArray(),
      db.saccoShares.toArray(),
      db.saccoInvestors.toArray(),
      db.saccoTransactions.toArray(),
      db.saccoSavings.toArray(),
      db.saccoYearlySavings.toArray()
    ])`;

const loadStartReplacement = `  loadSaccoData: async () => {
    set({ loading: true })
    let [members, shares, investors, transactions, savings, yearlySavings] = await Promise.all([
      db.saccoMembers.toArray(),
      db.saccoShares.toArray(),
      db.saccoInvestors.toArray(),
      db.saccoTransactions.toArray(),
      db.saccoSavings.toArray(),
      db.saccoYearlySavings.toArray()
    ])

    // Fast-seed from deduplicated seed if local DB is empty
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

// 3. In loadSaccoData, deduplicate across ALL sheets without suffixing sheetSource
const dedupKeyTarget = `const key = getSortedWords(m.name) + '_' + (m.sheetSource || 'default')`;
const dedupKeyReplacement = `const key = getSortedWords(m.name)`;

// Replace targets using normalized line endings
code = code.replace(/\r\n/g, '\n');

if (code.includes(loadStartTarget.replace(/\r\n/g, '\n'))) {
  code = code.replace(loadStartTarget.replace(/\r\n/g, '\n'), loadStartReplacement.replace(/\r\n/g, '\n'));
  console.log('✅ Updated loadSaccoData fast seed');
} else {
  console.log('⚠️ loadStartTarget not found');
}

if (code.includes(dedupKeyTarget)) {
  code = code.replace(dedupKeyTarget, dedupKeyReplacement);
  console.log('✅ Updated deduplication key to getSortedWords(m.name)');
} else {
  console.log('⚠️ dedupKeyTarget not found');
}

fs.writeFileSync('src/store/useSaccoStore.js', code, 'utf8');

