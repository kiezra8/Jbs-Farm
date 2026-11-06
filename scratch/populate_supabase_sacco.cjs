const XLSX = require('xlsx');
const { createClient } = require('@supabase/supabase-js');

const sb = createClient(
  'https://hkdcfkmtdlmslhasrnhv.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhrZGNma210ZGxtc2xoYXNybmh2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQxMDE2MDEsImV4cCI6MjA5OTY3NzYwMX0.TB27Z8U-xipyyHvOzxfk3ry0wk53mL7lN6j0824JGqQ'
);

const ALLOWED_COLS = {
  saccoMembers: [
    'id', 'name', 'phone', 'nin', 'category', 'photo',
    'correctBalance', 'jan', 'feb', 'mar', 'apr', 'may', 'jun',
    'jul', 'aug', 'sep', 'oct', 'nov', 'dec', 'total',
    'shares', 'admin', 'savings', 'mandatory', 'withdrawable',
    'requested', 'difference', 'noOfShares', 'sheetSource', 'createdAt'
  ],
  saccoShares: ['id', 'memberId', 'shareCount', 'createdAt'],
  saccoInvestors: [
    'id', 'memberId', 'name', 'category', 'investorType',
    'investmentPhase', 'marketingStrategy', 'programAmount',
    'investmentAmount', 'balance', 'moneyMakerAmount', 'cowsPerYear',
    'status', 'createdAt'
  ],
  saccoTransactions: [
    'id', 'date', 'type', 'source', 'category', 'amount',
    'paymentMethod', 'isBanked', 'description', 'createdAt'
  ],
  saccoSavings: ['id', 'memberId', 'savingAmount', 'updatedAt'],
  saccoYearlySavings: [
    'id', 'memberId', 'year', 'jan', 'feb', 'mar', 'apr', 'may',
    'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec', 'total', 'createdAt'
  ]
};

function sanitize(table, record) {
  const allowed = ALLOWED_COLS[table];
  if (!allowed) return { ...record };
  const clean = {};
  for (const k of allowed) {
    if (record[k] !== undefined) clean[k] = record[k];
  }
  if (table === 'saccoMembers' && typeof clean.category === 'string') {
    clean.category = [clean.category];
  }
  if (table === 'saccoTransactions' && record.memberId && (!clean.description || !clean.description.includes('[mid:'))) {
    clean.description = (`[mid:${record.memberId}] ` + (clean.description || '')).trim();
  }
  return clean;
}

function cleanName(name) {
  if (!name) return '';
  let n = String(name);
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
}

function parseAmount(val) {
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  if (!val) return 0;
  const clean = String(val).replace(/[^0-9.-]/g, '').trim();
  const num = parseFloat(clean);
  return isNaN(num) ? 0 : num;
}

function parseUnits(val) {
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  if (!val || val === '-' || val === '—') return 0;
  const n = parseInt(String(val).replace(/[^0-9]/g, ''), 10);
  return isNaN(n) ? 0 : n;
}

async function run() {
  console.log('--- Populating Supabase with complete SACCO data from Excel ---');
  const now = new Date().toISOString();
  
  const membersMap = new Map();
  const sharesList = [];
  const savingsList = [];
  const yearlyList = [];
  const investorsList = [];
  const transactionsList = [];

  // 1. Process Financial Year 1
  const wb1 = XLSX.readFile('Financial Year 1.xlsx');
  const ws1 = wb1.Sheets[wb1.SheetNames[0]];
  const rows1 = XLSX.utils.sheet_to_json(ws1, { header: 1, defval: '' });
  console.log('Year 1 raw rows:', rows1.length);

  for (let r = 2; r < rows1.length; r++) {
    const row = rows1[r];
    const rawName = cleanName(row[1]);
    if (!rawName || rawName.toUpperCase().includes('TOTAL')) continue;

    const correctBalance = parseAmount(row[2]);
    const jan = parseAmount(row[3]); const feb = parseAmount(row[4]); const mar = parseAmount(row[5]);
    const apr = parseAmount(row[6]); const may = parseAmount(row[7]); const jun = parseAmount(row[8]);
    const jul = parseAmount(row[9]); const aug = parseAmount(row[10]); const sep = parseAmount(row[11]);
    const oct = parseAmount(row[12]); const nov = parseAmount(row[13]); const dec = parseAmount(row[14]);
    const total = parseAmount(row[15]);
    const sharesAmt = parseAmount(row[16]);
    const admin = parseAmount(row[17]);
    const savings = parseAmount(row[18]);
    const mandatory = parseAmount(row[19]);
    const withdrawable = parseAmount(row[20]);
    const requested = parseAmount(row[21]);
    const difference = parseAmount(row[22]);
    const noOfShares = parseAmount(row[23]) || (sharesAmt > 0 ? Math.floor(sharesAmt / 100000) : 1);

    const memberId = 'y1-' + String(row[0] || (r - 1)).padStart(3, '0');
    const member = {
      id: memberId,
      name: rawName,
      phone: '',
      nin: '',
      category: ['Saving Member'],
      photo: '',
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
    };
    membersMap.set(memberId, member);
    sharesList.push({ id: 'share-' + memberId, memberId, shareCount: noOfShares, createdAt: now });
    savingsList.push({ id: 'sav-' + memberId, memberId, savingAmount: savings || total, updatedAt: now });
    yearlyList.push({ id: 'yr1-' + memberId, memberId, year: '2026', jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec, total, createdAt: now });
    if (total > 0) {
      transactionsList.push({
        id: 'tx-y1-' + memberId,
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
      });
    }
  }

  // 2. Process Financial Year 2
  const wb2 = XLSX.readFile('Fin Yrs Two II.xlsx');
  const ws2 = wb2.Sheets[wb2.SheetNames[0]];
  const rows2 = XLSX.utils.sheet_to_json(ws2, { header: 1, defval: '' });
  console.log('Year 2 raw rows:', rows2.length);

  for (let r = 2; r < rows2.length; r++) {
    const row = rows2[r];
    const rawName = cleanName(row[1]);
    if (!rawName || rawName === '=' || rawName.toUpperCase().includes('TOTAL') || String(row[0]).toUpperCase().includes('TOTAL')) continue;

    const jan = parseAmount(row[2]); const feb = parseAmount(row[3]); const mar = parseAmount(row[4]);
    const apr = parseAmount(row[5]); const may = parseAmount(row[6]); const jun = parseAmount(row[7]);
    const jul = parseAmount(row[8]); const aug = parseAmount(row[9]); const sep = parseAmount(row[10]);
    const oct = parseAmount(row[11]); const nov = parseAmount(row[12]); const dec = parseAmount(row[13]);
    const total = parseAmount(row[14]);
    const sharesAmt = parseAmount(row[15]);
    const admin = parseAmount(row[16]);
    const savings = parseAmount(row[17]);
    const mandatory = parseAmount(row[18]);
    const withdrawable = parseAmount(row[19]);
    const difference = parseAmount(row[20]);
    const requested = parseAmount(row[21]);
    const noOfShares = parseAmount(row[22]) || (sharesAmt > 0 ? Math.floor(sharesAmt / 100000) : 1);

    const memberId = 'y2-' + String(row[0] || (r - 1)).padStart(3, '0');
    const member = {
      id: memberId,
      name: rawName,
      phone: '',
      nin: '',
      category: ['Saving Member'],
      photo: '',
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
    };
    membersMap.set(memberId, member);
    sharesList.push({ id: 'share-' + memberId, memberId, shareCount: noOfShares, createdAt: now });
    savingsList.push({ id: 'sav-' + memberId, memberId, savingAmount: savings || total, updatedAt: now });
    yearlyList.push({ id: 'yr2-' + memberId, memberId, year: '2026-2027', jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec, total, createdAt: now });
    if (total > 0) {
      transactionsList.push({
        id: 'tx-y2-' + memberId,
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
      });
    }
  }

  // 3. Process Investors
  const wb3 = XLSX.readFile('INVESTOR FILE.xlsx');
  const ws3 = wb3.Sheets[wb3.SheetNames[0]];
  const rows3 = XLSX.utils.sheet_to_json(ws3, { header: 1, defval: '' });
  console.log('Investors raw rows:', rows3.length);

  for (let r = 2; r < rows3.length; r++) {
    const row = rows3[r];
    const rawName = cleanName(row[1]);
    if (!rawName || rawName.toUpperCase().includes('TOTAL')) continue;

    const rawCat = String(row[2] || '').trim().toUpperCase();
    let category = 'Money Maker';
    if (rawCat.includes('MONEY') && rawCat.includes('FARM')) category = 'Money & Farmer';
    else if (rawCat.includes('FARM')) category = 'New Farmer';

    const programAmount = parseAmount(row[3]);
    const investmentAmount = parseAmount(row[4]);
    const balance = parseAmount(row[5]);
    const moneyMakerAmount = parseUnits(row[6]);
    const cowsPerYear = parseUnits(row[7]);
    const status = (balance === 0 && investmentAmount > 0) ? 'CLEARED' : 'PENDING';
    const invId = 'inv-' + String(row[0] || (r - 1)).padStart(3, '0');

    investorsList.push({
      id: invId,
      memberId: invId,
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
      createdAt: now
    });

    if (investmentAmount > 0) {
      transactionsList.push({
        id: 'tx-inv-' + invId,
        memberId: invId,
        date: '2026-02-01',
        type: 'Income',
        source: 'Import',
        category: 'Investment Club',
        amount: investmentAmount,
        description: `JBS Investment Club payment - ${category} - ${rawName}`,
        paymentMethod: 'Bank',
        isBanked: true,
        createdAt: now
      });
    }
  }

  const allMembers = Array.from(membersMap.values());
  console.log(`Total Members: ${allMembers.length}`);
  console.log(`Total Shares: ${sharesList.length}`);
  console.log(`Total Savings: ${savingsList.length}`);
  console.log(`Total Yearly: ${yearlyList.length}`);
  console.log(`Total Investors: ${investorsList.length}`);
  console.log(`Total Transactions: ${transactionsList.length}`);

  // Upload to Supabase in chunks
  async function uploadInChunks(table, items) {
    const cleanItems = items.map(it => sanitize(table, it));
    for (let i = 0; i < cleanItems.length; i += 300) {
      const chunk = cleanItems.slice(i, i + 300);
      const { error } = await sb.from(table).upsert(chunk, { onConflict: 'id' });
      if (error) {
        console.error(`Error uploading to ${table} (chunk ${i}):`, error.message);
        throw error;
      }
    }
    console.log(`Uploaded ${cleanItems.length} records to Supabase [${table}]`);
  }

  await uploadInChunks('saccoMembers', allMembers);
  await uploadInChunks('saccoShares', sharesList);
  await uploadInChunks('saccoSavings', savingsList);
  await uploadInChunks('saccoYearlySavings', yearlyList);
  await uploadInChunks('saccoInvestors', investorsList);
  await uploadInChunks('saccoTransactions', transactionsList);

  console.log('ALL SACCO DATA SUCCESSFULLY POPULATED IN SUPABASE!');
}

run().catch(console.error);

