const XLSX = require('xlsx');
const { createClient } = require('@supabase/supabase-js');

const sb = createClient(
  'https://hkdcfkmtdlmslhasrnhv.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhrZGNma210ZGxtc2xoYXNybmh2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQxMDE2MDEsImV4cCI6MjA5OTY3NzYwMX0.TB27Z8U-xipyyHvOzxfk3ry0wk53mL7lN6j0824JGqQ'
);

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

async function syncAllYear2() {
  console.log('--- Ensuring all 200 Year 2 members are in Supabase ---');
  const wb = XLSX.readFile('Fin Yrs Two II.xlsx');
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });

  // Get current Year 2 members in Supabase
  const { data: existing } = await sb.from('saccoMembers').select('id, name').eq('sheetSource', 'Financial Year 2');
  const existingMap = new Map();
  existing.forEach(m => {
    existingMap.set(cleanName(m.name).toUpperCase(), m.id);
  });

  const membersToUpsert = [];
  const now = new Date().toISOString();

  for (let r = 2; r < rows.length; r++) {
    const row = rows[r];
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

    const existingId = existingMap.get(rawName.toUpperCase());
    const memberId = existingId || ('y2-' + String(row[0] || (r - 1)).padStart(3, '0'));

    membersToUpsert.push({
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
    });
  }

  console.log(`Upserting ${membersToUpsert.length} Year 2 members...`);
  const { error } = await sb.from('saccoMembers').upsert(membersToUpsert, { onConflict: 'id' });
  if (error) {
    console.error('Error upserting Year 2 members:', error.message);
  } else {
    console.log(`Successfully upserted all ${membersToUpsert.length} Year 2 members!`);
  }

  // Verify total count
  const { count } = await sb.from('saccoMembers').select('*', { count: 'exact', head: true }).eq('sheetSource', 'Financial Year 2');
  console.log(`Current Year 2 count in Supabase: ${count}`);
}

syncAllYear2().catch(console.error);

