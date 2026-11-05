const XLSX = require('xlsx')
const path = require('path')

function analyzeFile(filename) {
  const wb = XLSX.readFile(path.join('c:\\Users\\israe\\Documents\\Jbs-Farm', filename))
  console.log('\n' + '='.repeat(80))
  console.log('FILE:', filename)
  console.log('SHEETS:', wb.SheetNames)
  
  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName]
    const raw = XLSX.utils.sheet_to_json(ws, { defval: '', header: 1 })
    console.log('\n--- Sheet:', sheetName, '---')
    console.log('Total rows (raw):', raw.length)
    
    // Print first 15 rows to understand structure
    for (let i = 0; i < Math.min(15, raw.length); i++) {
      const r = raw[i]
      if (r.some(c => String(c).trim() !== '')) {
        console.log(`Row ${i}:`, JSON.stringify(r))
      }
    }

    // Find header row
    let headerIdx = -1
    for (let i = 0; i < Math.min(20, raw.length); i++) {
      const r = raw[i].map(c => String(c).toUpperCase().trim())
      const hasName = r.some(c => c === 'NAME' || c === 'NAMES' || c.includes('MEMBER'))
      const hasNum = r.some(c => c === 'NO' || c === 'NO.' || c === '#')
      if (hasName || hasNum) {
        headerIdx = i
        console.log('\nHEADER ROW at index', i, ':', JSON.stringify(raw[i]))
        break
      }
    }
    
    if (headerIdx >= 0) {
      const headers = raw[headerIdx].map(c => String(c).trim())
      let dataCount = 0
      for (let i = headerIdx + 1; i < raw.length; i++) {
        const r = raw[i]
        if (r.some(c => String(c).trim() !== '')) dataCount++
      }
      console.log('Data rows after header:', dataCount)
      
      // Show first 5 data rows
      console.log('\nFirst 5 data rows:')
      let shown = 0
      for (let i = headerIdx + 1; i < raw.length && shown < 5; i++) {
        const r = raw[i]
        if (r.some(c => String(c).trim() !== '')) {
          const obj = {}
          headers.forEach((h, idx) => { if (h) obj[h] = r[idx] })
          console.log(JSON.stringify(obj))
          shown++
        }
      }
      
      // Show last 3 data rows
      console.log('\nLast 3 data rows:')
      const dataRows = []
      for (let i = headerIdx + 1; i < raw.length; i++) {
        const r = raw[i]
        if (r.some(c => String(c).trim() !== '')) dataRows.push(r)
      }
      for (let i = Math.max(0, dataRows.length - 3); i < dataRows.length; i++) {
        const obj = {}
        headers.forEach((h, idx) => { if (h) obj[h] = dataRows[i][idx] })
        console.log(JSON.stringify(obj))
      }
    }
  }
}

analyzeFile('Financial Year 1.xlsx')
analyzeFile('Fin Yrs Two II.xlsx')
analyzeFile('INVESTOR FILE.xlsx')

