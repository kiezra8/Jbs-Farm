const fs = require('fs');
let code = fs.readFileSync('src/pages/Sacco/index.jsx', 'utf8');

// 1. Add getInvestorTypeForMember helper
const helperCode = `  // ─── Helper to identify if any member is an investor ────────────────────────
  const getInvestorTypeForMember = (row) => {
    if (!row) return null
    const inv = investors.find(i => (row.id && i.memberId === row.id) || (row.name && i.name && i.name.trim().toLowerCase() === row.name.trim().toLowerCase()))
    if (inv) return inv.investorType || 'Money Maker'
    const cats = Array.isArray(row.category) ? row.category : [row.category || '']
    if (cats.includes('New Farmer')) return 'New Farmer'
    if (cats.includes('Money Maker')) return 'Money Maker'
    return null
  }
`;

// Insert right before "// Filtered lists"
if (!code.includes('const getInvestorTypeForMember =')) {
  code = code.replace(
    '  // Filtered lists',
    helperCode + '\n  // Filtered lists'
  );
  console.log('✅ Added getInvestorTypeForMember helper');
}

// 2. Enhance filteredYear1 and filteredYear2 to also match investor types in search
const oldFilterYear1 = `const filteredYear1 = year1Members.filter(m => (m.name || '').toLowerCase().includes(searchQuery.toLowerCase().trim()))
  const filteredYear2 = year2Members.filter(m => (m.name || '').toLowerCase().includes(searchQuery.toLowerCase().trim()))`;

const newFilterYear1 = `const filteredYear1 = year1Members.filter(m => {
    const q = searchQuery.toLowerCase().trim()
    if (!q) return true
    const nameMatch = (m.name || '').toLowerCase().includes(q)
    const invType = (getInvestorTypeForMember(m) || '').toLowerCase()
    const invMatch = invType.includes(q) || (q === 'investor' && !!invType)
    return nameMatch || invMatch
  })
  const filteredYear2 = year2Members.filter(m => {
    const q = searchQuery.toLowerCase().trim()
    if (!q) return true
    const nameMatch = (m.name || '').toLowerCase().includes(q)
    const invType = (getInvestorTypeForMember(m) || '').toLowerCase()
    const invMatch = invType.includes(q) || (q === 'investor' && !!invType)
    return nameMatch || invMatch
  })`;

if (code.includes(oldFilterYear1)) {
  code = code.replace(oldFilterYear1, newFilterYear1);
  console.log('✅ Updated filteredYear1 and filteredYear2 search matching');
}

// 3. Update year1Columns and year2Columns to display the investor badge right beside their name
const oldYear1NameCol = `    { key: 'name', label: 'NAMES', render: (val, row) => (
      <button onClick={() => { setDetailedMemberId(row.id); setIsDetailsModalOpen(true) }} className="font-semibold text-emerald-400 hover:text-emerald-300 text-left underline decoration-emerald-500/30">
        {val}
      </button>
    )},`;

const newYear1NameCol = `    { key: 'name', label: 'NAMES', render: (val, row) => {
      const invType = getInvestorTypeForMember(row)
      return (
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={() => { setDetailedMemberId(row.id); setIsDetailsModalOpen(true) }} className="font-semibold text-emerald-400 hover:text-emerald-300 text-left underline decoration-emerald-500/30">
            {val}
          </button>
          {invType ? (
            <span className={\`px-2 py-0.5 rounded-full text-[9px] font-bold tracking-wide uppercase \${
              invType === 'New Farmer'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
            }\`} title={\`JBS Investment Club: \${invType}\`}>
              {invType}
            </span>
          ) : null}
        </div>
      )
    }},`;

// Replace in both year1Columns and year2Columns
if (code.includes(oldYear1NameCol)) {
  code = code.replace(oldYear1NameCol, newYear1NameCol);
  // Replace the second occurrence for Year 2
  if (code.includes(oldYear1NameCol)) {
    code = code.replace(oldYear1NameCol, newYear1NameCol);
  }
  console.log('✅ Added investor badge to Year 1 and Year 2 NAMES column');
}

fs.writeFileSync('src/pages/Sacco/index.jsx', code, 'utf8');

