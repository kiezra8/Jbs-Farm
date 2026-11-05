const XLSX = require('xlsx')

// Let's test the exact importSmartExcel parser logic
const cleanName = (n) => (!n ? '' : String(n).trim().replace(/\s+/g, ' '))
const parseAmount = (val) => {
  if (typeof val === 'number') return isNaN(val) ? 0 : val
  if (!val) return 0
  const clean = String(val).replace(/[^0-9.-]/g, '').trim()
  const num = parseFloat(clean)
  return isNaN(num) ? 0 : num
}
const parseUnits = (val) => {
  if (typeof val === 'number') return isNaN(val) ? 0 : val
  if (!val || val === '-' || val === '—') return 0
  const n = parseInt(String(val).replace(/[^0-9]/g, ''), 10)
  return isNaN(n) ? 0 : n
}
const normalizeInvestorCategory = (rawCat) => {
  const s = String(rawCat || '').trim().toUpperCase()
  if (s.includes('MONEY') && s.includes('FARM')) return 'Money & Farmer'
  if (s.includes('FARM')) return 'New Farmer'
  return 'Money Maker'
}

// 1. Year 1
const wb1 = XLSX.readFile('c:\\Users\\israe\\Documents\\Jbs-Farm\\Financial Year 1.xlsx')
const raw1 = XLSX.utils.sheet_to_json(wb1.Sheets['Sheet1'], { header: 1, defval: '' })
let y1 = []
for (let r = 2; r < raw1.length; r++) {
  const row = raw1[r]
  if (!row) continue
  const rawName = cleanName(row[1])
  if (!rawName || rawName.toUpperCase().includes('TOTAL')) continue
  const correctBalance = parseAmount(row[2])
  const jan = parseAmount(row[3]); const feb = parseAmount(row[4]); const mar = parseAmount(row[5])
  const apr = parseAmount(row[6]); const may = parseAmount(row[7]); const jun = parseAmount(row[8])
  const jul = parseAmount(row[9]); const aug = parseAmount(row[10]); const sep = parseAmount(row[11])
  const oct = parseAmount(row[12]); const nov = parseAmount(row[13]); const dec = parseAmount(row[14])
  const sharesAmt = parseAmount(row[16])
  const admin = row[17] !== '' && row[17] !== undefined ? parseAmount(row[17]) : 50000
  const savings = parseAmount(row[18])
  const total = row[15] !== '' && row[15] !== undefined
    ? parseAmount(row[15])
    : ((correctBalance + jan + feb + mar + apr + may + jun + jul + aug + sep + oct + nov + dec) || (sharesAmt + admin + savings))
  const mandatory = parseAmount(row[19])
  const withdrawable = parseAmount(row[20])
  const requested = parseAmount(row[21])
  const difference = parseAmount(row[22])
  const noOfShares = parseAmount(row[23]) || Math.max(1, Math.floor(sharesAmt / 100000))
  const fileNo = Number(row[0]) || (r - 1)
  y1.push({ fileNo, rawName, total, sharesAmt, admin, savings })
}

// 2. Year 2
const wb2 = XLSX.readFile('c:\\Users\\israe\\Documents\\Jbs-Farm\\Fin Yrs Two II.xlsx')
const raw2 = XLSX.utils.sheet_to_json(wb2.Sheets['Sheet1'], { header: 1, defval: '' })
let y2 = []
for (let r = 2; r < raw2.length; r++) {
  const row = raw2[r]
  if (!row) continue
  const rawName = cleanName(row[1])
  if (!rawName || rawName === '=' || rawName.toUpperCase().includes('TOTAL') || String(row[0]).toUpperCase().includes('TOTAL')) continue
  const jan = parseAmount(row[2]); const feb = parseAmount(row[3]); const mar = parseAmount(row[4])
  const apr = parseAmount(row[5]); const may = parseAmount(row[6]); const jun = parseAmount(row[7])
  const jul = parseAmount(row[8]); const aug = parseAmount(row[9]); const sep = parseAmount(row[10])
  const oct = parseAmount(row[11]); const nov = parseAmount(row[12]); const dec = parseAmount(row[13])
  const sharesAmt = parseAmount(row[15])
  const admin = row[16] !== '' && row[16] !== undefined ? parseAmount(row[16]) : 50000
  const savings = parseAmount(row[17])
  const total = row[14] !== '' && row[14] !== undefined
    ? parseAmount(row[14])
    : ((jan + feb + mar + apr + may + jun + jul + aug + sep + oct + nov + dec) || (sharesAmt + admin + savings))
  const mandatory = parseAmount(row[18])
  const withdrawable = parseAmount(row[19])
  const difference = parseAmount(row[20])
  const requested = parseAmount(row[21])
  const noOfShares = parseAmount(row[22]) || Math.max(1, Math.floor(sharesAmt / 100000))
  const fileNo = Number(row[0]) || (r - 1)
  y2.push({ fileNo, rawName, total, sharesAmt, admin, savings })
}

// 3. Investors
const wb3 = XLSX.readFile('c:\\Users\\israe\\Documents\\Jbs-Farm\\INVESTOR FILE.xlsx')
const raw3 = XLSX.utils.sheet_to_json(wb3.Sheets['Sheet1'], { header: 1, defval: '' })
let inv = []
for (let r = 2; r < raw3.length; r++) {
  const row = raw3[r]
  if (!row) continue
  const rawName = cleanName(row[1])
  if (!rawName || rawName.toUpperCase().includes('TOTAL')) continue
  const category = normalizeInvestorCategory(row[2])
  const programAmount = parseAmount(row[3])
  const investmentAmount = parseAmount(row[4])
  const balance = parseAmount(row[5])
  const moneyMakerAmount = parseUnits(row[6])
  const cowsPerYear = parseUnits(row[7])
  const status = (balance === 0 && investmentAmount > 0) ? 'CLEARED' : 'PENDING'
  const fileNo = Number(row[0]) || (r - 1)
  inv.push({ fileNo, rawName, category, programAmount, investmentAmount, balance, moneyMakerAmount, cowsPerYear, status })
}

console.log('=== VERIFICATION SUMMARY ===')
console.log('Year 1 Count:', y1.length, '(expected 321)')
console.log('Year 2 Count:', y2.length, '(expected 200)')
console.log('Investors Count:', inv.length, '(expected 78)')

const y2TotalSum = y2.reduce((s, r) => s + r.total, 0)
const y2SharesSum = y2.reduce((s, r) => s + r.sharesAmt, 0)
const y2AdminSum = y2.reduce((s, r) => s + r.admin, 0)
const y2SavingsSum = y2.reduce((s, r) => s + r.savings, 0)
console.log('\nYear 2 Exact Match Check:')
console.log('Total:', y2TotalSum, 'vs 90507600 (Diff:', y2TotalSum - 90507600, ')')
console.log('Shares:', y2SharesSum, 'vs 63100000 (Diff:', y2SharesSum - 63100000, ')')
console.log('Admin:', y2AdminSum, 'vs 8800000 (Diff:', y2AdminSum - 8800000, ')')
console.log('Savings:', y2SavingsSum, 'vs 18557600 (Diff:', y2SavingsSum - 18557600, ')')

const invAmtSum = inv.reduce((s, r) => s + r.programAmount, 0)
const invPaidSum = inv.reduce((s, r) => s + r.investmentAmount, 0)
const invBalSum = inv.reduce((s, r) => s + r.balance, 0)
const invMMSum = inv.reduce((s, r) => s + r.moneyMakerAmount, 0)
const invNFSum = inv.reduce((s, r) => s + r.cowsPerYear, 0)
console.log('\nInvestors Exact Match Check:')
console.log('Program Amount:', invAmtSum, 'vs 712000000 (Diff:', invAmtSum - 712000000, ')')
console.log('Paid:', invPaidSum, 'vs 692650000 (Diff:', invPaidSum - 692650000, ')')
console.log('Balance:', invBalSum, 'vs 19350000 (Diff:', invBalSum - 19350000, ')')
console.log('MM Units:', invMMSum, 'vs 22 (Diff:', invMMSum - 22, ')')
console.log('NF Cows:', invNFSum, 'vs 68 (Diff:', invNFSum - 68, ')')

