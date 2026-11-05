const XLSX = require('xlsx');
const { createClient } = require('../node_modules/@supabase/supabase-js');
const crypto = require('crypto');
const fs = require('fs');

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

function getSortedWords(name) {
  const cleaned = cleanName(name).toLowerCase().replace(/\b\d+\b/g, '');
  return cleaned.split(' ').filter(w => w.length > 1).sort().join(' ');
}

async function rebuildCleanDatabase() {
  console.log('--- Cleaning tables in Supabase ---');
  await sb.from('saccoInvestors').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await sb.from('saccoYearlySavings').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await sb.from('saccoShares').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await sb.from('saccoSavings').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await sb.from('saccoMembers').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  console.log('✅ Supabase cleaned.');

  const now = new Date().toISOString();

  // Registry of Unique Human Beings
  const memberRegistry = new Map();

  function getOrCreateMember(rawName) {
    const cName = cleanName(rawName);
    const key = getSortedWords(cName);
    if (!key) return null;

    if (memberRegistry.has(key)) {
      return memberRegistry.get(key);
    }

    const member = {
      id: crypto.randomUUID(),
      name: cName,
      phone: '',
      nin: '',
      category: ['Saving Member'],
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
      sheetSource: 'Member',
      createdAt: now
    };
    memberRegistry.set(key, member);
    return member;
  }

  // 1. Ingest Year 1
  console.log('\n--- Ingesting Financial Year 1 ---');
  const wb1 = XLSX.readFile('Financial Year 1.xlsx');
  const rows1 = XLSX.utils.sheet_to_json(wb1.Sheets[wb1.SheetNames[0]], { header: 1, defval: '' });
  const allYearly = [];

  let y1Count = 0;
  for (let i = 2; i < rows1.length; i++) {
    const raw = String(rows1[i][1] || '').trim();
    if (!raw || raw.toUpperCase() === 'TOTALS' || raw.toUpperCase() === 'TOTAL') continue;
    const member = getOrCreateMember(raw);
    if (!member) continue;

    const correctBalance = Number(rows1[i][2]) || 0;
    const jan = Number(rows1[i][3]) || 0;
    const feb = Number(rows1[i][4]) || 0;
    const mar = Number(rows1[i][5]) || 0;
    const apr = Number(rows1[i][6]) || 0;
    const may = Number(rows1[i][7]) || 0;
    const jun = Number(rows1[i][8]) || 0;
    const jul = Number(rows1[i][9]) || 0;
    const aug = Number(rows1[i][10]) || 0;
    const sep = Number(rows1[i][11]) || 0;
    const oct = Number(rows1[i][12]) || 0;
    const nov = Number(rows1[i][13]) || 0;
    const dec = Number(rows1[i][14]) || 0;
    const total = Number(rows1[i][15]) || (correctBalance + jan + feb + mar + apr + may + jun + jul + aug + sep + oct + nov + dec);
    const shares = Number(rows1[i][16]) || 0;
    const admin = Number(rows1[i][17]) || 50000;
    const savings = Number(rows1[i][18]) || 0;
    const mandatory = Number(rows1[i][19]) || 0;
    const withdrawable = Number(rows1[i][20]) || 0;
    const requested = Number(rows1[i][21]) || 0;
    const difference = Number(rows1[i][22]) || (total - (shares + admin + savings));
    const noOfShares = Number(rows1[i][23]) || Math.max(1, Math.floor(shares / 100000));

    // Store baseline values on member record
    member.correctBalance = correctBalance;
    member.jan = jan; member.feb = feb; member.mar = mar; member.apr = apr;
    member.may = may; member.jun = jun; member.jul = jul; member.aug = aug;
    member.sep = sep; member.oct = oct; member.nov = nov; member.dec = dec;
    member.total = total;
    member.shares = shares;
    member.admin = admin;
    member.savings = savings;
    member.mandatory = mandatory;
    member.withdrawable = withdrawable;
    member.requested = requested;
    member.difference = difference;
    member.noOfShares = noOfShares;
    member.sheetSource = 'Financial Year 1';

    // Store in yearly
    allYearly.push({
      id: crypto.randomUUID(),
      memberId: member.id,
      year: '2026',
      jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec,
      total,
      createdAt: now
    });

    y1Count++;
  }
  console.log(`✅ Processed ${y1Count} Year 1 records.`);

  // 2. Ingest Year 2
  console.log('\n--- Ingesting Financial Year 2 ---');
  const wb2 = XLSX.readFile('Fin Yrs Two II.xlsx');
  const rows2 = XLSX.utils.sheet_to_json(wb2.Sheets[wb2.SheetNames[0]], { header: 1, defval: '' });

  let y2Count = 0;
  for (let i = 2; i < rows2.length; i++) {
    const raw = String(rows2[i][1] || '').trim();
    if (!raw || raw.toUpperCase() === 'TOTALS' || raw.toUpperCase() === 'TOTAL') continue;
    const member = getOrCreateMember(raw);
    if (!member) continue;

    const jan = Number(rows2[i][2]) || 0;
    const feb = Number(rows2[i][3]) || 0;
    const mar = Number(rows2[i][4]) || 0;
    const apr = Number(rows2[i][5]) || 0;
    const may = Number(rows2[i][6]) || 0;
    const jun = Number(rows2[i][7]) || 0;
    const jul = Number(rows2[i][8]) || 0;
    const aug = Number(rows2[i][9]) || 0;
    const sep = Number(rows2[i][10]) || 0;
    const oct = Number(rows2[i][11]) || 0;
    const nov = Number(rows2[i][12]) || 0;
    const dec = Number(rows2[i][13]) || 0;
    const total = Number(rows2[i][14]) || (jan + feb + mar + apr + may + jun + jul + aug + sep + oct + nov + dec);
    const shares = Number(rows2[i][15]) || 0;
    const noOfShares = Number(rows2[i][22]) || Math.max(1, Math.floor(shares / 100000));

    // If new to Year 2, set primary sheetSource
    if (!member.sheetSource || member.sheetSource === 'Member') {
      member.sheetSource = 'Financial Year 2';
      member.jan = jan; member.feb = feb; member.mar = mar; member.apr = apr;
      member.may = may; member.jun = jun; member.jul = jul; member.aug = aug;
      member.sep = sep; member.oct = oct; member.nov = nov; member.dec = dec;
      member.total = total;
      member.shares = shares;
      member.noOfShares = noOfShares;
    } else {
      // Member in both Year 1 and Year 2
      member.sheetSource = 'Both Years';
      member.total += total;
      member.shares = Math.max(member.shares, shares);
      member.noOfShares = Math.max(member.noOfShares, noOfShares);
    }

    allYearly.push({
      id: crypto.randomUUID(),
      memberId: member.id,
      year: '2026-2027',
      jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec,
      total,
      createdAt: now
    });

    y2Count++;
  }
  console.log(`✅ Processed ${y2Count} Year 2 records.`);

  // 3. Ingest Investors
  console.log('\n--- Ingesting Investors ---');
  const wb3 = XLSX.readFile('INVESTMENT PHASE.xlsx');
  const rows3 = XLSX.utils.sheet_to_json(wb3.Sheets[wb3.SheetNames[0]], { header: 1, defval: '' });
  const allInvestors = [];

  let invCount = 0;
  for (let i = 2; i < rows3.length; i++) {
    const raw = String(rows3[i][1] || '').trim();
    if (!raw || raw.toUpperCase() === 'TOTALS' || raw.toUpperCase() === 'TOTAL') continue;
    const member = getOrCreateMember(raw);
    if (!member) continue;

    const program = Number(rows3[i][2]) || 8000000;
    const paid = Number(rows3[i][3]) || 0;
    const balance = Number(rows3[i][4]) || Math.max(0, program - paid);
    const status = String(rows3[i][5] || (balance === 0 && paid > 0 ? 'CLEARED' : 'PENDING')).trim();
    const isCleared = (balance === 0 && paid > 0) || status.toUpperCase() === 'CLEARED';

    // Differentiate New Farmer vs Money Maker
    const rawUpper = raw.toUpperCase();
    const isNewFarmer = rawUpper.includes('FARM') || rawUpper.includes('COW') || rawUpper.includes('HEIFER');
    const investorType = isNewFarmer ? 'New Farmer' : 'Money Maker';

    if (!member.category.includes('Investor')) member.category.push('Investor');
    if (!member.category.includes(investorType)) member.category.push(investorType);

    allInvestors.push({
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
      moneyMakerAmount: Math.round((program / 8000000) * 350000),
      cowsPerYear: isNewFarmer ? Math.round(program / 8000000) : 0,
      createdAt: now
    });

    invCount++;
  }
  console.log(`✅ Processed ${invCount} Investors.`);

  const allMembers = Array.from(memberRegistry.values());
  const allShares = allMembers.map(m => ({
    id: crypto.randomUUID(),
    memberId: m.id,
    shareCount: Math.max(1, m.noOfShares || 1),
    createdAt: now
  }));
  const allSavings = allMembers.map(m => ({
    id: crypto.randomUUID(),
    memberId: m.id,
    savingAmount: m.savings || m.total,
    updatedAt: now
  }));

  console.log('\n=========================================');
  console.log(`UNIQUE MEMBERS (No Duplicates!): ${allMembers.length}`);
  console.log(`Year 1 Yearly records: ${allYearly.filter(y => y.year === '2026').length}`);
  console.log(`Year 2 Yearly records: ${allYearly.filter(y => y.year === '2026-2027').length}`);
  console.log(`Investors records: ${allInvestors.length}`);
  console.log('=========================================');

  // Push clean dataset to Supabase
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
  }

  await pushChunked('saccoMembers', allMembers);
  await pushChunked('saccoShares', allShares);
  await pushChunked('saccoSavings', allSavings);
  await pushChunked('saccoYearlySavings', allYearly);
  await pushChunked('saccoInvestors', allInvestors);

  // Update local seed file
  const seed = {
    members: allMembers,
    shares: allShares,
    savings: allSavings,
    yearlySavings: allYearly,
    investors: allInvestors
  };
  fs.writeFileSync('src/db/sacco_seed.json', JSON.stringify(seed, null, 2));
  console.log('✅ Exported sacco_seed.json cleanly.');

  console.log('\n🎉 DEDUPLICATED CLEAN DATABASE READY!');
}

rebuildCleanDatabase().catch(console.error);

