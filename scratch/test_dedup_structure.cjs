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

function getSortedWords(name) {
  const cleaned = cleanName(name).toLowerCase().replace(/\b\d+\b/g, '');
  return cleaned.split(' ').filter(w => w.length > 1).sort().join(' ');
}

async function verifyDeduplication() {
  console.log('--- Testing Unified Member Registry ---');

  const wb1 = XLSX.readFile('Financial Year 1.xlsx');
  const rows1 = XLSX.utils.sheet_to_json(wb1.Sheets[wb1.SheetNames[0]], { header: 1 });

  const wb2 = XLSX.readFile('Fin Yrs Two II.xlsx');
  const rows2 = XLSX.utils.sheet_to_json(wb2.Sheets[wb2.SheetNames[0]], { header: 1 });

  const wb3 = XLSX.readFile('INVESTMENT PHASE.xlsx');
  const rows3 = XLSX.utils.sheet_to_json(wb3.Sheets[wb3.SheetNames[0]], { header: 1 });

  const membersByWordKey = new Map();

  function getOrCreateMember(rawName) {
    const cName = cleanName(rawName);
    const key = getSortedWords(cName);
    if (!key) return null;

    if (membersByWordKey.has(key)) {
      return membersByWordKey.get(key);
    }

    const newMember = {
      id: crypto.randomUUID(),
      name: cName,
      phone: '',
      nin: '',
      category: ['Saving Member'],
      photo: '',
      total: 0,
      shares: 0,
      admin: 50000,
      savings: 0,
      mandatory: 0,
      withdrawable: 0,
      requested: 0,
      difference: 0,
      noOfShares: 1,
      createdAt: new Date().toISOString()
    };
    membersByWordKey.set(key, newMember);
    return newMember;
  }

  // 1. Ingest Year 1
  let y1Count = 0;
  for (let i = 2; i < rows1.length; i++) {
    const raw = String(rows1[i][1] || '').trim();
    if (!raw || raw.toUpperCase() === 'TOTALS' || raw.toUpperCase() === 'TOTAL') continue;
    const m = getOrCreateMember(raw);
    if (m) {
      y1Count++;
      m.total += Number(rows1[i][15]) || 0;
      m.shares = Math.max(m.shares, Number(rows1[i][16]) || 0);
      m.noOfShares = Math.max(m.noOfShares, Number(rows1[i][23]) || 1);
    }
  }

  // 2. Ingest Year 2
  let y2Count = 0;
  for (let i = 2; i < rows2.length; i++) {
    const raw = String(rows2[i][1] || '').trim();
    if (!raw || raw.toUpperCase() === 'TOTALS' || raw.toUpperCase() === 'TOTAL') continue;
    const m = getOrCreateMember(raw);
    if (m) {
      y2Count++;
      m.total += Number(rows2[i][14]) || 0;
      m.shares = Math.max(m.shares, Number(rows2[i][15]) || 0);
      m.noOfShares = Math.max(m.noOfShares, Number(rows2[i][22]) || 1);
    }
  }

  // 3. Ingest Investors
  let invCount = 0;
  for (let i = 2; i < rows3.length; i++) {
    const raw = String(rows3[i][1] || '').trim();
    if (!raw || raw.toUpperCase() === 'TOTALS' || raw.toUpperCase() === 'TOTAL') continue;
    const m = getOrCreateMember(raw);
    if (m) {
      invCount++;
      if (!m.category.includes('Investor')) m.category.push('Investor');
      if (!m.category.includes('Money Maker')) m.category.push('Money Maker');
    }
  }

  console.log('Year 1 entries mapped:', y1Count);
  console.log('Year 2 entries mapped:', y2Count);
  console.log('Investor entries mapped:', invCount);
  console.log('Total UNIQUE Members in Registry:', membersByWordKey.size);

  // Check sample multi-module member
  const alex = membersByWordKey.get(getSortedWords('Alex Bawa'));
  console.log('Alex Bawa unique record:', alex);
}

verifyDeduplication().catch(console.error);

