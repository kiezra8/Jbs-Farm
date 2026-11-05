const XLSX = require('xlsx')
const path = require('path')

// Deep analysis of Year 1 actual column layout
function deepAnalyze(filename, label) {
  const wb = XLSX.readFile(path.join('c:\\Users\\israe\\Documents\\Jbs-Farm', filename))
  const ws = wb.Sheets[wb.SheetNames[0]]
  const raw = XLSX.utils.sheet_to_json(ws, { defval: '', header: 1 })
  
  // Row 0 = title, Row 1 = headers, Row 2+ = data
  console.log('\n=====', label, '=====')
  console.log('Title row (0):', JSON.stringify(raw[0]))
  console.log('Header row (1):', JSON.stringify(raw[1]))
  console.log()
  
  const headers = raw[1]
  headers.forEach((h, i) => {
    if (String(h).trim()) console.log(`  col[${i}] = "${h}"`)
  })
  
  // Sample 10 random data rows showing every column
  console.log('\nSample data rows with column mapping:')
  let count = 0
  for (let r = 2; r < raw.length && count < 8; r++) {
    const row = raw[r]
    const name = row[1]
    if (!name || String(name).trim() === '' || String(name).toUpperCase().includes('TOTAL')) continue
    console.log(`\nRow ${r} - ${name}:`)
    headers.forEach((h, i) => {
      const val = row[i]
      if (String(val).trim() !== '' && String(val) !== '0') {
        console.log(`  ${h || 'col'+i}[${i}] = ${JSON.stringify(val)}`)
      }
    })
    count++
  }
  
  return { headers, raw }
}

deepAnalyze('Financial Year 1.xlsx', 'FINANCIAL YEAR 1')
deepAnalyze('Fin Yrs Two II.xlsx', 'FINANCIAL YEAR 2')

// Investor file deep analysis
console.log('\n===== INVESTOR FILE =====')
const wb3 = XLSX.readFile('c:\\Users\\israe\\Documents\\Jbs-Farm\\INVESTOR FILE.xlsx')
const ws3 = wb3.Sheets[wb3.SheetNames[0]]
const raw3 = XLSX.utils.sheet_to_json(ws3, { defval: '', header: 1 })
console.log('Row 0 (title):', JSON.stringify(raw3[0]))
console.log('Row 1 (headers):', JSON.stringify(raw3[1]))
console.log()
const invHeaders = raw3[1]
invHeaders.forEach((h, i) => { if (String(h).trim()) console.log(`  col[${i}] = "${h}"`) })
console.log('\nAll', raw3.length - 2, 'investor rows:')
let totalMM = 0, totalNF = 0
const categories = {}
const amounts = new Set()
for (let r = 2; r < raw3.length; r++) {
  const row = raw3[r]
  const no = row[0], name = row[1], cat = row[2], amt = row[3], paid = row[4], bal = row[5], mm = row[6], nf = row[7]
  if (!name || String(name).trim() === '') continue
  const catKey = String(cat).trim()
  categories[catKey] = (categories[catKey] || 0) + 1
  amounts.add(amt)
  totalMM += Number(mm) || 0
  totalNF += Number(nf) || 0
}
console.log('Categories:', JSON.stringify(categories))
console.log('Unique amounts:', [...amounts].sort((a,b)=>a-b))
console.log('Total MM units:', totalMM)
console.log('Total NF cows:', totalNF)
console.log('Total investors:', raw3.length - 2)

