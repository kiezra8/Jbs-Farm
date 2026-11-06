const XLSX = require('xlsx');
const { createClient } = require('@supabase/supabase-js');
const sb = createClient('https://hkdcfkmtdlmslhasrnhv.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhrZGNma210ZGxtc2xoYXNybmh2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQxMDE2MDEsImV4cCI6MjA5OTY3NzYwMX0.TB27Z8U-xipyyHvOzxfk3ry0wk53mL7lN6j0824JGqQ');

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

async function findMissing() {
  const wb = XLSX.readFile('Fin Yrs Two II.xlsx');
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });
  
  const { data: sbMembers } = await sb.from('saccoMembers').select('name').eq('sheetSource', 'Financial Year 2');
  const sbNames = new Set(sbMembers.map(m => cleanName(m.name).toUpperCase()));

  const missing = [];
  for (let i = 2; i < rows.length; i++) {
    const r = rows[i];
    const name = cleanName(r[1]);
    if (!name || name === '=' || name.toUpperCase().includes('TOTAL')) continue;
    if (!sbNames.has(name.toUpperCase())) {
      missing.push({ row: i + 1, no: r[0], name: r[1], cleaned: name });
    }
  }
  console.log('Missing Year 2 members (' + missing.length + '):', missing);
}
findMissing();

