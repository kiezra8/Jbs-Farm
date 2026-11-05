const XLSX = require('xlsx')

function analyzeAll() {
  const f1 = 'Financial Year 1.xlsx'
  const f2 = 'Fin Yrs Two II.xlsx'
  const f3 = 'INVESTOR FILE.xlsx'

  const wb1 = XLSX.readFile(`c:\\Users\\israe\\Documents\\Jbs-Farm\\${f1}`)
  const raw1 = XLSX.utils.sheet_to_json(wb1.Sheets['Sheet1'], { header: 1, defval: '' })
  console.log('===', f1, '===')
  raw1[1].forEach((h, i) => console.log(`  [${i}]: "${h}"`))

  const wb2 = XLSX.readFile(`c:\\Users\\israe\\Documents\\Jbs-Farm\\${f2}`)
  const raw2 = XLSX.utils.sheet_to_json(wb2.Sheets['Sheet1'], { header: 1, defval: '' })
  console.log('\n===', f2, '===')
  raw2[1].forEach((h, i) => console.log(`  [${i}]: "${h}"`))

  const wb3 = XLSX.readFile(`c:\\Users\\israe\\Documents\\Jbs-Farm\\${f3}`)
  const raw3 = XLSX.utils.sheet_to_json(wb3.Sheets['Sheet1'], { header: 1, defval: '' })
  console.log('\n===', f3, '===')
  raw3[1].forEach((h, i) => console.log(`  [${i}]: "${h}"`))
}

analyzeAll()

