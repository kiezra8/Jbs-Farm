const XLSX = require('xlsx');
const { createClient } = require('../node_modules/@supabase/supabase-js');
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

async function testSupabaseImport() {
  console.log('Testing upload of sample rows...');
  
  // Year 1 test
  const wb1 = XLSX.readFile('Financial Year 1.xlsx');
  const rows1 = XLSX.utils.sheet_to_json(wb1.Sheets[wb1.SheetNames[0]], { header: 1, defval: '' });
  const sampleY1 = {
    id: 'test-y1-' + Date.now(),
    name: cleanName(rows1[2][1]),
    phone: '',
    nin: '',
    category: ['Saving Member'],
    photo: '',
    correctBalance: Number(rows1[2][2]) || 0,
    jan: Number(rows1[2][3]) || 0,
    feb: Number(rows1[2][4]) || 0,
    mar: Number(rows1[2][5]) || 0,
    apr: Number(rows1[2][6]) || 0,
    may: Number(rows1[2][7]) || 0,
    jun: Number(rows1[2][8]) || 0,
    jul: Number(rows1[2][9]) || 0,
    aug: Number(rows1[2][10]) || 0,
    sep: Number(rows1[2][11]) || 0,
    oct: Number(rows1[2][12]) || 0,
    nov: Number(rows1[2][13]) || 0,
    dec: Number(rows1[2][14]) || 0,
    total: Number(rows1[2][15]) || 0,
    shares: Number(rows1[2][16]) || 0,
    admin: Number(rows1[2][17]) || 0,
    savings: Number(rows1[2][18]) || 0,
    mandatory: Number(rows1[2][19]) || 0,
    withdrawable: Number(rows1[2][20]) || 0,
    requested: Number(rows1[2][21]) || 0,
    difference: Number(rows1[2][22]) || 0,
    noOfShares: Number(rows1[2][23]) || 0,
    sheetSource: 'Financial Year 1',
    createdAt: new Date().toISOString()
  };

  const { error: err1 } = await sb.from('saccoMembers').insert(sampleY1);
  if (err1) console.error('Error sample Y1:', err1);
  else {
    console.log('✅ Sample Year 1 row inserted successfully!');
    await sb.from('saccoMembers').delete().eq('id', sampleY1.id);
  }

  // Investment test
  const wb3 = XLSX.readFile('INVESTMENT PHASE.xlsx');
  const rows3 = XLSX.utils.sheet_to_json(wb3.Sheets[wb3.SheetNames[0]], { header: 1, defval: '' });
  const sampleInv = {
    id: 'test-inv-' + Date.now(),
    memberId: 'mem-' + Date.now(),
    name: cleanName(rows3[2][1]),
    category: 'Money Maker',
    investorType: 'Money Maker',
    investmentPhase: 'Phase 1',
    marketingStrategy: false,
    investmentAmount: Number(rows3[2][3]) || 0,
    programAmount: Number(rows3[2][2]) || 0,
    balance: Number(rows3[2][4]) || 0,
    status: String(rows3[2][5] || 'CLEARED'),
    moneyMakerAmount: 350000,
    cowsPerYear: 0,
    createdAt: new Date().toISOString()
  };

  const { error: err3 } = await sb.from('saccoInvestors').insert(sampleInv);
  if (err3) console.error('Error sample Inv:', err3);
  else {
    console.log('✅ Sample Investor row inserted successfully!');
    await sb.from('saccoInvestors').delete().eq('id', sampleInv.id);
  }
}

testSupabaseImport().catch(console.error);

