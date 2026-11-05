const XLSX = require('xlsx');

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

const wb1 = XLSX.readFile('Financial Year 1.xlsx');
const rows1 = XLSX.utils.sheet_to_json(wb1.Sheets[wb1.SheetNames[0]], { header: 1 });
const names1 = rows1.slice(2).map(r => cleanName(r[1])).filter(n => n && n.toUpperCase() !== 'TOTALS');

const wb2 = XLSX.readFile('Fin Yrs Two II.xlsx');
const rows2 = XLSX.utils.sheet_to_json(wb2.Sheets[wb2.SheetNames[0]], { header: 1 });
const names2 = rows2.slice(2).map(r => cleanName(r[1])).filter(n => n && n.toUpperCase() !== 'TOTALS');

const wb3 = XLSX.readFile('INVESTMENT PHASE.xlsx');
const rows3 = XLSX.utils.sheet_to_json(wb3.Sheets[wb3.SheetNames[0]], { header: 1 });
const names3 = rows3.slice(2).map(r => cleanName(r[1])).filter(n => n && n.toUpperCase() !== 'TOTALS');

const uniqueMap = new Map();
function addNames(list, src) {
  list.forEach(n => {
    const key = n.toLowerCase();
    if (!uniqueMap.has(key)) uniqueMap.set(key, { name: n, sources: [] });
    uniqueMap.get(key).sources.push(src);
  });
}
addNames(names1, 'Year 1');
addNames(names2, 'Year 2');
addNames(names3, 'Investors');

console.log('Year 1 count:', names1.length);
console.log('Year 2 count:', names2.length);
console.log('Investors count:', names3.length);
console.log('Total UNIQUE human beings across all 3 files:', uniqueMap.size);

let multi = 0;
uniqueMap.forEach((v, k) => {
  if (v.sources.length > 1) {
    multi++;
    if (multi <= 10) console.log('  Multi-source member:', v.name, '->', v.sources);
  }
});
console.log('Members participating in multiple modules:', multi);

