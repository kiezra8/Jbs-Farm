const fs = require('fs');

// 1. Update src/db/schema.js
let schema = fs.readFileSync('src/db/schema.js', 'utf8');
if (!schema.includes('db.version(9)')) {
  const v9Code = `// ─── Version 9: Index memberId on saccoTransactions for member lookups ───────
db.version(9).stores({
  animals:          'id, tagNumber, name, breed, gender, status, createdAt, updatedAt',
  healthRecords:    'id, animalId, type, date, createdAt, updatedAt',
  breedingRecords:  'id, animalId, type, date, status, createdAt, updatedAt',
  milkRecords:      'id, animalId, date, session, createdAt',
  feedInventory:    'id, feedType, updatedAt',
  feedTransactions: 'id, feedType, type, date, createdAt',
  finances:         'id, category, type, date, createdAt',
  staff:            'id, name, role, status, createdAt',
  attendance:       'id, staffId, date, status, createdAt',
  tasks:            'id, staffId, status, dueDate, createdAt',
  notifications:    'id, type, read, createdAt',
  syncQueue:        '++id, table, operation, recordId, data, status, createdAt',
  settings:         'key',
  saccoMembers:     'id, name, phone, nin, category',
  saccoShares:      'id, memberId, shareCount, createdAt',
  saccoInvestors:   'id, memberId, category, investorType, investmentPhase, marketingStrategy, moneyMakerAmount, cowsPerYear, pairedWith, pairedWithName, createdAt',
  saccoTransactions: 'id, memberId, date, type, source, category, amount, createdAt',
  saccoSavings:     'id, memberId, savingAmount, updatedAt',
  saccoYearlySavings: 'id, memberId, year, jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec, total, createdAt'
})

`;

  const syncMarker = '// ─── Auto-generate UUIDs';
  schema = schema.replace(syncMarker, v9Code + syncMarker);
  fs.writeFileSync('src/db/schema.js', schema, 'utf8');
  console.log('✅ Added version(9) with indexed memberId to src/db/schema.js');
} else {
  console.log('src/db/schema.js already has version(9)');
}

// 2. Update src/store/useSaccoStore.js
// Safe-guard line 311 so that querying saccoTransactions never fails even if indexedDB hasn't upgraded yet
let store = fs.readFileSync('src/store/useSaccoStore.js', 'utf8');
const targetLine = 'const dupTx = await db.saccoTransactions.where({ memberId: dup.id }).toArray()';
const safeReplacement = `let dupTx = []
          try {
            dupTx = await db.saccoTransactions.where({ memberId: dup.id }).toArray()
          } catch (_) {
            const allTx = await db.saccoTransactions.toArray()
            dupTx = allTx.filter(t => t.memberId === dup.id)
          }`;

if (store.includes(targetLine)) {
  store = store.replace(targetLine, safeReplacement);
  fs.writeFileSync('src/store/useSaccoStore.js', store, 'utf8');
  console.log('✅ Added safe fallback for saccoTransactions lookup in useSaccoStore.js');
} else {
  console.log('Target line not found in useSaccoStore.js, checking alternate...');
}

