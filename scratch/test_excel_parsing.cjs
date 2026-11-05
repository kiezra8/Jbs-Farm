const XLSX = require('xlsx');
const fs = require('fs');

async function testImport(filename) {
  console.log(`\nTesting import for: ${filename}`);
  const buffer = fs.readFileSync(filename);
  const wb = XLSX.read(buffer, { type: 'buffer' });
  console.log('Sheet names:', wb.SheetNames);
  
  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    const rawRows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
    console.log(`Sheet "${sheetName}": ${rawRows.length} rows`);
    
    let headerIdx = -1;
    for (let r = 0; r < Math.min(10, rawRows.length); r++) {
      if (rawRows[r].some(c => {
        const s = String(c).trim().toUpperCase();
        return s === 'NAMES' || s === 'NAME';
      })) {
        headerIdx = r;
        break;
      }
    }
    console.log(`Header row index: ${headerIdx}`);
    if (headerIdx !== -1) {
      const headers = rawRows[headerIdx].map(h => String(h).trim().toUpperCase());
      const isInvestment = headers.includes('PROGRAM') || headers.includes('PAID') || sheetName.toUpperCase().includes('INVEST');
      const isYear1 = headers.some(h => h.includes('CORRECT BALANCE')) || String(rawRows[0]?.[1] || '').toUpperCase().includes('FULLY PAID') || sheetName.toUpperCase().includes('YEAR 1');
      const isYear2 = !isInvestment && !isYear1;
      console.log(`Detection: isInvestment=${isInvestment}, isYear1=${isYear1}, isYear2=${isYear2}`);
    }
  }
}

async function run() {
  await testImport('Financial Year 1.xlsx');
  await testImport('Fin Yrs Two II.xlsx');
  await testImport('INVESTMENT PHASE.xlsx');
}

run().catch(console.error);

