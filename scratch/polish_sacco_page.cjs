const fs = require('fs');
let code = fs.readFileSync('src/pages/Sacco/index.jsx', 'utf8');

// 1. Fix filter pill labels (remove any leading whitespace or leftover artifact)
code = code.replace(
  `{ label: ' Money Makers', value: 'Money Maker', count: invMoneyMakerCount }`,
  `{ label: 'Money Makers', value: 'Money Maker', count: invMoneyMakerCount }`
);
code = code.replace(
  `{ label: ' New Farmers', value: 'New Farmer', count: invNewFarmerCount }`,
  `{ label: 'New Farmers', value: 'New Farmer', count: invNewFarmerCount }`
);

// 2. Add EXPECTED DIVIDEND column to investorColumns right after investorType
const targetCol = `    { key: 'investorType', label: 'INVESTOR TYPE', render: (v, row) => {`;
const replaceCol = `    { key: 'investorType', label: 'INVESTOR PROGRAM', render: (v, row) => {`;

if (code.includes(targetCol)) {
  code = code.replace(targetCol, replaceCol);
}

// Check if expected dividend column is already in investorColumns
if (!code.includes(`key: 'dividend'`)) {
  const statusCol = `{ key: 'status', label: 'STATUS'`;
  const dividendAndStatusCol = `{ key: 'dividend', label: 'EXPECTED RETURNS', render: (_, row) => {
      const isNewFarmer = (row.investorType || row.category) === 'New Farmer'
      if (isNewFarmer) {
        const cows = row.cowsPerYear || Math.round((row.programAmount || 8000000) / 8000000) || 1
        return <span className="text-xs font-semibold text-emerald-400">{cows} Heifer / yr (Livestock)</span>
      }
      const monthly = row.moneyMakerAmount || Math.round(((row.programAmount || 8000000) / 8000000) * 350000)
      return <span className="text-xs font-semibold text-amber-300">{formatUGX(monthly)} / mo (Cash)</span>
    }},
    { key: 'status', label: 'STATUS'`;

  code = code.replace(statusCol, dividendAndStatusCol);
  console.log('✅ Added EXPECTED RETURNS column to Investment Club');
}

// 3. Fix Source / Module badge in directory
code = code.replace(
  `    { key: 'sheetSource', label: 'Module / Source', render: (v) => (
      <span className="text-[11px] font-mono text-slate-400 px-2 py-0.5 rounded bg-white/5 border border-white/10">
        {v || 'Member'}
      </span>
    )},`,
  `    { key: 'sheetSource', label: 'Module Participation', render: (v, row) => {
      const source = v || 'Member'
      if (source === 'Both Years') {
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-500/15 text-indigo-400 border border-indigo-500/25">Year 1 & Year 2</span>
      }
      if (source === 'Financial Year 1' || source === 'GENERAL MEMBERSHIP') {
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">Financial Year 1</span>
      }
      if (source === 'Financial Year 2' || source === 'JUNE MEMBERSHIP') {
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-teal-500/15 text-teal-400 border border-teal-500/25">Financial Year 2</span>
      }
      if (source === 'INVESTMENT PHASE' || source === 'Investment Club') {
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-500/15 text-purple-400 border border-purple-500/25">Investment Club</span>
      }
      return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-500/10 text-slate-400 border border-slate-500/20">{source}</span>
    }},`
);

// 4. Update the Import Button text and add helper badge
code = code.replace(
  `<Upload size={14} /> {members.length > 0 ? 'Update from Excel' : 'Import Excel File'}`,
  `<Upload size={14} /> Import / Update Excel`
);

fs.writeFileSync('src/pages/Sacco/index.jsx', code, 'utf8');
console.log('✅ Sacco/index.jsx fully polished');

