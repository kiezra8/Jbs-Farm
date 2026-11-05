const XLSX = require('xlsx');
const { createClient } = require('../node_modules/@supabase/supabase-js');
const crypto = require('crypto');

const SUPABASE_URL = 'https://hkdcfkmtdlmslhasrnhv.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhrZGNma210ZGxtc2xoYXNybmh2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQxMDE2MDEsImV4cCI6MjA5OTY3NzYwMX0.TB27Z8U-xipyyHvOzxfk3ry0wk53mL7lN6j0824JGqQ';
const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const cleanName = (name) => {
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
};

async function run() {
  console.log('--- Cleaning old Sacco tables in Supabase ---');
  await sb.from('saccoInvestors').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await sb.from('saccoYearlySavings').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await sb.from('saccoShares').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await sb.from('saccoSavings').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await sb.from('saccoMembers').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  console.log('✅ Cleared old Sacco data from Supabase.');

  const now = new Date().toISOString();
  const allMembers = [];
  const allShares = [];
  const allSavings = [];
  const allYearly = [];
  const allInvestors = [];

  // 1. Process Financial Year 1
  console.log('\n--- Processing Financial Year 1.xlsx ---');
  const wb1 = XLSX.readFile('Financial Year 1.xlsx');
  const ws1 = wb1.Sheets[wb1.SheetNames[0]];
  const rows1 = XLSX.utils.sheet_to_json(ws1, { header: 1, defval: '' });

  let y1Count = 0;
  for (let i = 2; i < rows1.length; i++) {
    const r = rows1[i];
    const rawName = String(r[1] || '').trim();
    if (!rawName || rawName.toUpperCase() === 'TOTALS' || rawName.toUpperCase() === 'TOTAL') continue;
    
    const name = cleanName(rawName);
    const memberId = crypto.randomUUID();
    const correctBalance = Number(r[2]) || 0;
    const jan = Number(r[3]) || 0;
    const feb = Number(r[4]) || 0;
    const mar = Number(r[5]) || 0;
    const apr = Number(r[6]) || 0;
    const may = Number(r[7]) || 0;
    const jun = Number(r[8]) || 0;
    const jul = Number(r[9]) || 0;
    const aug = Number(r[10]) || 0;
    const sep = Number(r[11]) || 0;
    const oct = Number(r[12]) || 0;
    const nov = Number(r[13]) || 0;
    const dec = Number(r[14]) || 0;
    const total = Number(r[15]) || (correctBalance + jan + feb + mar + apr + may + jun + jul + aug + sep + oct + nov + dec);
    const sharesAmt = Number(r[16]) || 0;
    const admin = Number(r[17]) || 50000;
    const savings = Number(r[18]) || 0;
    const mandatory = Number(r[19]) || 0;
    const withdrawable = Number(r[20]) || 0;
    const requested = Number(r[21]) || 0;
    const difference = Number(r[22]) || (total - (sharesAmt + admin + savings));
    const noOfShares = Number(r[23]) || Math.max(1, Math.floor(sharesAmt / 100000));

    const memberRecord = {
      id: memberId,
      name,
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
    allMembers.push(memberRecord);

    allShares.push({
      id: crypto.randomUUID(),
      memberId,
      shareCount: noOfShares,
      createdAt: now
    });

    allSavings.push({
      id: crypto.randomUUID(),
      memberId,
      savingAmount: savings || total,
      updatedAt: now
    });

    allYearly.push({
      id: crypto.randomUUID(),
      memberId,
      year: '2026',
      jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec,
      total,
      createdAt: now
    });

    y1Count++;
  }
  console.log(`✅ Prepared ${y1Count} Year 1 records.`);

  // 2. Process Financial Year 2
  console.log('\n--- Processing Fin Yrs Two II.xlsx ---');
  const wb2 = XLSX.readFile('Fin Yrs Two II.xlsx');
  const ws2 = wb2.Sheets[wb2.SheetNames[0]];
  const rows2 = XLSX.utils.sheet_to_json(ws2, { header: 1, defval: '' });

  let y2Count = 0;
  for (let i = 2; i < rows2.length; i++) {
    const r = rows2[i];
    const rawName = String(r[1] || '').trim();
    if (!rawName || rawName.toUpperCase() === 'TOTALS' || rawName.toUpperCase() === 'TOTAL') continue;
    
    const name = cleanName(rawName);
    const memberId = crypto.randomUUID();
    const jan = Number(r[2]) || 0;
    const feb = Number(r[3]) || 0;
    const mar = Number(r[4]) || 0;
    const apr = Number(r[5]) || 0;
    const may = Number(r[6]) || 0;
    const jun = Number(r[7]) || 0;
    const jul = Number(r[8]) || 0;
    const aug = Number(r[9]) || 0;
    const sep = Number(r[10]) || 0;
    const oct = Number(r[11]) || 0;
    const nov = Number(r[12]) || 0;
    const dec = Number(r[13]) || 0;
    const total = Number(r[14]) || (jan + feb + mar + apr + may + jun + jul + aug + sep + oct + nov + dec);
    const sharesAmt = Number(r[15]) || 0;
    const admin = Number(r[16]) || 50000;
    const savings = Number(r[17]) || 0;
    const mandatory = Number(r[18]) || 0;
    const withdrawable = Number(r[19]) || 0;
    const difference = Number(r[20]) || (total - (sharesAmt + admin + savings));
    const requested = Number(r[21]) || 0;
    const noOfShares = Number(r[22]) || Math.max(1, Math.floor(sharesAmt / 100000));

    const memberRecord = {
      id: memberId,
      name,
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
    allMembers.push(memberRecord);

    allShares.push({
      id: crypto.randomUUID(),
      memberId,
      shareCount: noOfShares,
      createdAt: now
    });

    allSavings.push({
      id: crypto.randomUUID(),
      memberId,
      savingAmount: savings || total,
      updatedAt: now
    });

    allYearly.push({
      id: crypto.randomUUID(),
      memberId,
      year: '2026-2027',
      jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec,
      total,
      createdAt: now
    });

    y2Count++;
  }
  console.log(`✅ Prepared ${y2Count} Year 2 records.`);

  // 3. Process INVESTMENT PHASE
  console.log('\n--- Processing INVESTMENT PHASE.xlsx ---');
  const wb3 = XLSX.readFile('INVESTMENT PHASE.xlsx');
  const ws3 = wb3.Sheets[wb3.SheetNames[0]];
  const rows3 = XLSX.utils.sheet_to_json(ws3, { header: 1, defval: '' });

  let invCount = 0;
  for (let i = 2; i < rows3.length; i++) {
    const r = rows3[i];
    const rawName = String(r[1] || '').trim();
    if (!rawName || rawName.toUpperCase() === 'TOTALS' || rawName.toUpperCase() === 'TOTAL') continue;
    
    const name = cleanName(rawName);
    const programAmt = Number(r[2]) || 8000000;
    const paidAmt = Number(r[3]) || 0;
    const balanceAmt = Number(r[4]) || Math.max(0, programAmt - paidAmt);
    const statusVal = String(r[5] || (balanceAmt === 0 && paidAmt > 0 ? 'CLEARED' : 'PENDING')).trim();
    const isCleared = (balanceAmt === 0 && paidAmt > 0) || statusVal.toUpperCase() === 'CLEARED';

    // Find existing member in allMembers if any
    let matchedMember = allMembers.find(m => m.name.toLowerCase() === name.toLowerCase());
    let memberId;

    if (matchedMember) {
      memberId = matchedMember.id;
      if (!matchedMember.category.includes('Investor')) matchedMember.category.push('Investor');
      if (!matchedMember.category.includes('Money Maker')) matchedMember.category.push('Money Maker');
    } else {
      memberId = crypto.randomUUID();
      const newMember = {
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
      };
      allMembers.push(newMember);
      allShares.push({ id: crypto.randomUUID(), memberId, shareCount: 1, createdAt: now });
      allSavings.push({ id: crypto.randomUUID(), memberId, savingAmount: 0, updatedAt: now });
    }

    allInvestors.push({
      id: crypto.randomUUID(),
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
    });

    invCount++;
  }
  console.log(`✅ Prepared ${invCount} Investor records.`);

  // Push all to Supabase in chunks
  async function pushChunked(tableName, records) {
    console.log(`Pushing ${records.length} records to Supabase [${tableName}]...`);
    for (let i = 0; i < records.length; i += 300) {
      const chunk = records.slice(i, i + 300);
      const { error } = await sb.from(tableName).upsert(chunk, { onConflict: 'id' });
      if (error) {
        console.error(`❌ Error pushing chunk ${i} to ${tableName}:`, error.message);
        throw error;
      }
    }
    console.log(`✅ All ${records.length} records pushed to [${tableName}].`);
  }

  await pushChunked('saccoMembers', allMembers);
  await pushChunked('saccoShares', allShares);
  await pushChunked('saccoSavings', allSavings);
  await pushChunked('saccoYearlySavings', allYearly);
  await pushChunked('saccoInvestors', allInvestors);

  console.log('\n🎉 ALL SACCO DATA POPULATED TO SUPABASE SUCCESSFULLY!');
}

run().catch(console.error);

