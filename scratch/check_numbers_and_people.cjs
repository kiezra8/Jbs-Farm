const XLSX = require('xlsx')
const wb = XLSX.readFile('c:\\Users\\israe\\Documents\\Jbs-Farm\\INVESTOR FILE.xlsx')
const ws = wb.Sheets['Sheet1']
const raw = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' })

const numbers = []
for (let r = 2; r < raw.length; r++) {
  const row = raw[r]
  numbers.push({ excelRow: r + 1, noCol: row[0], name: row[1] })
}
console.log('Total entries:', numbers.length)
console.log('First 5:', numbers.slice(0, 5))
console.log('Last 5:', numbers.slice(-5))

// Check if any numbers are missing from 1 to 78
for (let i = 1; i <= 78; i++) {
  if (!numbers.some(n => Number(n.noCol) === i)) {
    console.log(`Missing NO: ${i}`)
  }
}

// Check how many people total including paired investors (with &)
let individualCount = 0
for (const n of numbers) {
  if (n.name.includes('&')) {
    const parts = n.name.split('&').map(s => s.trim())
    individualCount += parts.length
    console.log(`Paired row #${n.noCol} (Excel row ${n.excelRow}): "${n.name}" -> ${parts.length} individuals:`, parts)
  } else {
    individualCount += 1
  }
}
console.log('\nTotal investment portfolio entries (units):', numbers.length)
console.log('Total individual people named across all rows:', individualCount)

