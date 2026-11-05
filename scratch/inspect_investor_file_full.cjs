const XLSX = require('xlsx')

const wb = XLSX.readFile('c:\\Users\\israe\\Documents\\Jbs-Farm\\INVESTOR FILE.xlsx')
console.log('Sheet names:', wb.SheetNames)

for (const s of wb.SheetNames) {
  const ws = wb.Sheets[s]
  const raw = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' })
  console.log(`\nSheet "${s}": Total raw rows = ${raw.length}`)
  for (let r = 0; r < raw.length; r++) {
    const row = raw[r]
    console.log(`Row ${r}:`, JSON.stringify(row))
  }
}

