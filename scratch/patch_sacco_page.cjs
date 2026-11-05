const fs = require('fs');
let code = fs.readFileSync('src/pages/Sacco/index.jsx', 'utf8');

// ──────────────────────────────────────────────────────────────────────────────
// 1. Add toggleInvestorType and ArrowRightLeft icon to imports / destructuring
// ──────────────────────────────────────────────────────────────────────────────

// Add ArrowRightLeft to lucide import
code = code.replace(
  "import { Plus, Search, Filter, Upload, Edit2, Trash2, Building2, Users, Coins, TrendingUp, Wallet, PiggyBank, DollarSign, Download, FileText, FileSpreadsheet, CheckCircle2, Clock } from 'lucide-react'",
  "import { Plus, Search, Filter, Upload, Edit2, Trash2, Building2, Users, Coins, TrendingUp, Wallet, PiggyBank, DollarSign, Download, FileText, FileSpreadsheet, CheckCircle2, Clock, ArrowRightLeft, Sprout, Banknote } from 'lucide-react'"
);

// Add toggleInvestorType to store destructuring
code = code.replace(
  `    importSmartExcel\n  } = useSaccoStore()`,
  `    importSmartExcel,\n    toggleInvestorType\n  } = useSaccoStore()`
);

// ──────────────────────────────────────────────────────────────────────────────
// 2. Add investorTypeFilter state
// ──────────────────────────────────────────────────────────────────────────────
code = code.replace(
  "const [investorStatusFilter, setInvestorStatusFilter] = useState('')",
  "const [investorStatusFilter, setInvestorStatusFilter] = useState('')\n  const [investorTypeFilter, setInvestorTypeFilter] = useState('')"
);

// ──────────────────────────────────────────────────────────────────────────────
// 3. Update investorForm to include investorType
// ──────────────────────────────────────────────────────────────────────────────
code = code.replace(
  `  const initialInvestorForm = {\n    name: '',\n    programAmount: 8000000,\n    investmentAmount: 0,\n    balance: 8000000,\n    status: 'PENDING'\n  }`,
  `  const initialInvestorForm = {\n    name: '',\n    programAmount: 8000000,\n    investmentAmount: 0,\n    balance: 8000000,\n    status: 'PENDING',\n    investorType: 'Money Maker'\n  }`
);

// ──────────────────────────────────────────────────────────────────────────────
// 4. Update data slicing to include 'Both Years' members in both lists
// ──────────────────────────────────────────────────────────────────────────────
code = code.replace(
  `const year1Members = members.filter(m => m.sheetSource === 'Financial Year 1' || m.sheetSource === 'GENERAL MEMBERSHIP')
  const year2Members = members.filter(m => m.sheetSource === 'Financial Year 2' || m.sheetSource === 'JUNE MEMBERSHIP')`,
  `const year1Members = members.filter(m => m.sheetSource === 'Financial Year 1' || m.sheetSource === 'GENERAL MEMBERSHIP' || m.sheetSource === 'Both Years')
  const year2Members = members.filter(m => m.sheetSource === 'Financial Year 2' || m.sheetSource === 'JUNE MEMBERSHIP' || m.sheetSource === 'Both Years')`
);

// ──────────────────────────────────────────────────────────────────────────────
// 5. Update filteredInvestors to respect investorTypeFilter
// ──────────────────────────────────────────────────────────────────────────────
code = code.replace(
  `const filteredInvestors = investors.filter(i => {
    const matchesSearch = (i.name || '').toLowerCase().includes(searchQuery.toLowerCase().trim())
    const matchesStatus = investorStatusFilter ? i.status === investorStatusFilter : true
    return matchesSearch && matchesStatus
  })`,
  `const filteredInvestors = investors.filter(i => {
    const matchesSearch = (i.name || '').toLowerCase().includes(searchQuery.toLowerCase().trim())
    const matchesStatus = investorStatusFilter ? i.status === investorStatusFilter : true
    const matchesType = investorTypeFilter ? i.investorType === investorTypeFilter : true
    return matchesSearch && matchesStatus && matchesType
  })`
);

// ──────────────────────────────────────────────────────────────────────────────
// 6. Add investor type stats
// ──────────────────────────────────────────────────────────────────────────────
code = code.replace(
  `const invPendingCount = investors.filter(i => i.status !== 'CLEARED').length`,
  `const invPendingCount = investors.filter(i => i.status !== 'CLEARED').length
  const invMoneyMakerCount = investors.filter(i => i.investorType === 'Money Maker' || !i.investorType).length
  const invNewFarmerCount = investors.filter(i => i.investorType === 'New Farmer').length`
);

// ──────────────────────────────────────────────────────────────────────────────
// 7. Rebuild investorColumns to add INVESTOR TYPE column with toggle badge
// ──────────────────────────────────────────────────────────────────────────────
const oldInvestorColumns = `  // Investment Club Columns
  const investorColumns = [
    { key: 'index', label: '#', render: (_, __, i) => <span className="text-slate-500 font-medium text-xs">{i + 1}</span> },
    { key: 'name', label: 'NAMES', render: (val, row) => (
      <span className="font-semibold text-white">{val}</span>
    )},
    { key: 'programAmount', label: 'PROGRAM', render: (v) => <span className="font-mono text-purple-300 font-semibold">{formatUGX(v)}</span> },
    { key: 'investmentAmount', label: 'PAID', render: (v) => <span className="font-bold text-emerald-400">{formatUGX(v)}</span> },
    { key: 'balance', label: 'BALANCE', render: (v) => <span className={\`font-mono text-xs \${v === 0 ? 'text-slate-500' : 'text-amber-400 font-semibold'}\`}>{formatUGX(v)}</span> },
    { key: 'status', label: 'STATUS', render: (v) => (
      <span className={\`px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wide flex items-center gap-1 w-fit \${
        v === 'CLEARED' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
      }\`}>
        {v === 'CLEARED' ? <CheckCircle2 size={11} /> : <Clock size={11} />}
        {v}
      </span>
    )},
    { key: 'actions', label: 'ACTIONS', sortable: false, render: (_, row) => (
      <div className="flex items-center gap-1.5">
        <button onClick={() => {
          setEditingInvestor(row)
          setInvestorForm({
            name: row.name || '',
            programAmount: row.programAmount || 8000000,
            investmentAmount: row.investmentAmount || 0,
            balance: row.balance || 0,
            status: row.status || 'PENDING'
          })
          setIsInvestorModalOpen(true)
        }} className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white" title="Edit Investor">
          <Edit2 size={13} />
        </button>
        <button onClick={() => { setSelectedItem(row); setIsDeleteOpen(true) }} className="p-1 rounded-lg hover:bg-red-500/20 text-slate-400 hover:text-red-400" title="Delete">
          <Trash2 size={13} />
        </button>
      </div>
    )}
  ]`;

const newInvestorColumns = `  // Investment Club Columns
  const investorColumns = [
    { key: 'index', label: '#', render: (_, __, i) => <span className="text-slate-500 font-medium text-xs">{i + 1}</span> },
    { key: 'name', label: 'NAMES', render: (val, row) => (
      <span className="font-semibold text-white">{val}</span>
    )},
    { key: 'investorType', label: 'INVESTOR TYPE', render: (v, row) => {
      const isNewFarmer = v === 'New Farmer'
      return (
        <button
          onClick={() => toggleInvestorType(row.id)}
          className={\`px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wide flex items-center gap-1.5 w-fit cursor-pointer transition-all hover:scale-105 \${
            isNewFarmer
              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/30'
              : 'bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:bg-amber-500/30'
          }\`}
          title={\`Click to switch to \${isNewFarmer ? 'Money Maker' : 'New Farmer'}\`}
        >
          {isNewFarmer ? <Sprout size={11} /> : <Banknote size={11} />}
          {isNewFarmer ? '🌱 New Farmer' : '💰 Money Maker'}
          <ArrowRightLeft size={9} className="ml-0.5 opacity-50" />
        </button>
      )
    }},
    { key: 'programAmount', label: 'PROGRAM', render: (v) => <span className="font-mono text-purple-300 font-semibold">{formatUGX(v)}</span> },
    { key: 'investmentAmount', label: 'PAID', render: (v) => <span className="font-bold text-emerald-400">{formatUGX(v)}</span> },
    { key: 'balance', label: 'BALANCE', render: (v) => <span className={\`font-mono text-xs \${v === 0 ? 'text-slate-500' : 'text-amber-400 font-semibold'}\`}>{formatUGX(v)}</span> },
    { key: 'status', label: 'STATUS', render: (v) => (
      <span className={\`px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wide flex items-center gap-1 w-fit \${
        v === 'CLEARED' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
      }\`}>
        {v === 'CLEARED' ? <CheckCircle2 size={11} /> : <Clock size={11} />}
        {v}
      </span>
    )},
    { key: 'actions', label: 'ACTIONS', sortable: false, render: (_, row) => (
      <div className="flex items-center gap-1.5">
        <button onClick={() => {
          setEditingInvestor(row)
          setInvestorForm({
            name: row.name || '',
            programAmount: row.programAmount || 8000000,
            investmentAmount: row.investmentAmount || 0,
            balance: row.balance || 0,
            status: row.status || 'PENDING',
            investorType: row.investorType || 'Money Maker'
          })
          setIsInvestorModalOpen(true)
        }} className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white" title="Edit Investor">
          <Edit2 size={13} />
        </button>
        <button onClick={() => { setSelectedItem(row); setIsDeleteOpen(true) }} className="p-1 rounded-lg hover:bg-red-500/20 text-slate-400 hover:text-red-400" title="Delete">
          <Trash2 size={13} />
        </button>
      </div>
    )}
  ]`;

if (code.includes(oldInvestorColumns)) {
  code = code.replace(oldInvestorColumns, newInvestorColumns);
  console.log('✅ Updated investorColumns with INVESTOR TYPE column');
} else {
  console.log('⚠️ investorColumns target not found');
}

// ──────────────────────────────────────────────────────────────────────────────
// 8. Add investor type filter pills before the investment table
// ──────────────────────────────────────────────────────────────────────────────
const investmentTableTarget = `          {/* Investment Table */}
          <DataTable columns={investorColumns} data={filteredInvestors} pageSize={15} />`;

const investmentTableReplacement = `          {/* Investor Type Filter Pills */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Filter by Type:</span>
            {[
              { label: 'All Investors', value: '', count: investors.length },
              { label: '💰 Money Makers', value: 'Money Maker', count: invMoneyMakerCount },
              { label: '🌱 New Farmers', value: 'New Farmer', count: invNewFarmerCount }
            ].map(f => (
              <button
                key={f.value}
                onClick={() => setInvestorTypeFilter(f.value)}
                className={\`px-3 py-1.5 rounded-full text-[11px] font-semibold transition-all flex items-center gap-1.5 \${
                  investorTypeFilter === f.value
                    ? 'bg-purple-500/30 text-purple-300 border border-purple-500/40 shadow-lg shadow-purple-500/10'
                    : 'bg-white/5 text-slate-400 border border-white/10 hover:bg-white/10 hover:text-white'
                }\`}
              >
                {f.label}
                <span className={\`px-1.5 py-0.5 rounded-full text-[9px] font-bold \${
                  investorTypeFilter === f.value ? 'bg-purple-500/40 text-purple-200' : 'bg-white/10 text-slate-500'
                }\`}>{f.count}</span>
              </button>
            ))}
          </div>

          {/* Investment Table */}
          <DataTable columns={investorColumns} data={filteredInvestors} pageSize={15} />`;

if (code.includes(investmentTableTarget)) {
  code = code.replace(investmentTableTarget, investmentTableReplacement);
  console.log('✅ Added investor type filter pills');
} else {
  console.log('⚠️ investmentTableTarget not found');
}

// ──────────────────────────────────────────────────────────────────────────────
// 9. Update investor modal to include Investor Type selector
// ──────────────────────────────────────────────────────────────────────────────
const modalBannerTarget = `          <div className="p-3 bg-purple-500/10 border border-purple-500/20 rounded-xl text-xs text-purple-300 flex items-center justify-between">
            <span className="font-semibold">JBS INVESTMENT CLUB</span>
            <span className="font-mono">Investment Phase 1 &amp; 2</span>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">Investor Name (NAMES) *</label>`;

const modalBannerReplacement = `          <div className="p-3 bg-purple-500/10 border border-purple-500/20 rounded-xl text-xs text-purple-300 flex items-center justify-between">
            <span className="font-semibold">JBS INVESTMENT CLUB</span>
            <span className="font-mono">Investment Phase 1 &amp; 2</span>
          </div>

          {/* Investor Type Selector */}
          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-2">INVESTOR TYPE *</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setInvestorForm(p => ({ ...p, investorType: 'Money Maker' }))}
                className={\`p-3 rounded-xl border-2 transition-all text-left \${
                  investorForm.investorType !== 'New Farmer'
                    ? 'border-amber-500/50 bg-amber-500/10 shadow-lg shadow-amber-500/5'
                    : 'border-white/10 bg-white/5 hover:border-amber-500/30'
                }\`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <Banknote size={16} className="text-amber-400" />
                  <span className="font-bold text-sm text-amber-300">💰 Money Maker</span>
                </div>
                <p className="text-[10px] text-slate-400">Monthly cash returns • UGX 350K/8M per year</p>
              </button>
              <button
                type="button"
                onClick={() => setInvestorForm(p => ({ ...p, investorType: 'New Farmer' }))}
                className={\`p-3 rounded-xl border-2 transition-all text-left \${
                  investorForm.investorType === 'New Farmer'
                    ? 'border-emerald-500/50 bg-emerald-500/10 shadow-lg shadow-emerald-500/5'
                    : 'border-white/10 bg-white/5 hover:border-emerald-500/30'
                }\`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <Sprout size={16} className="text-emerald-400" />
                  <span className="font-bold text-sm text-emerald-300">🌱 New Farmer</span>
                </div>
                <p className="text-[10px] text-slate-400">Livestock dividend • 1 cow per 8M invested/year</p>
              </button>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">Investor Name (NAMES) *</label>`;

if (code.includes(modalBannerTarget)) {
  code = code.replace(modalBannerTarget, modalBannerReplacement);
  console.log('✅ Updated investor modal with investor type selector');
} else {
  console.log('⚠️ modalBannerTarget not found');
}

// ──────────────────────────────────────────────────────────────────────────────
// 10. Update directory category badges to be color-coded
// ──────────────────────────────────────────────────────────────────────────────
const oldCategoryRender = `    { key: 'category', label: 'Category', render: (val) => {
      const cats = Array.isArray(val) ? val : [val || 'Saving Member']
      return (
        <div className="flex gap-1 flex-wrap">
          {cats.map(c => (
            <span key={c} className="px-2 py-0.5 rounded-full text-[9px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">{c}</span>
          ))}
        </div>
      )
    }}`;

const newCategoryRender = `    { key: 'category', label: 'Category', render: (val) => {
      const cats = Array.isArray(val) ? val : [val || 'Saving Member']
      const badgeColor = (c) => {
        if (c === 'New Farmer') return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25'
        if (c === 'Money Maker') return 'bg-amber-500/15 text-amber-300 border-amber-500/25'
        if (c === 'Investor') return 'bg-purple-500/15 text-purple-400 border-purple-500/25'
        return 'bg-slate-500/10 text-slate-400 border-slate-500/20'
      }
      const badgeIcon = (c) => {
        if (c === 'New Farmer') return '🌱 '
        if (c === 'Money Maker') return '💰 '
        if (c === 'Investor') return '📈 '
        return ''
      }
      return (
        <div className="flex gap-1 flex-wrap">
          {cats.map(c => (
            <span key={c} className={\`px-2 py-0.5 rounded-full text-[9px] font-medium border \${badgeColor(c)}\`}>{badgeIcon(c)}{c}</span>
          ))}
        </div>
      )
    }}`;

if (code.includes(oldCategoryRender)) {
  code = code.replace(oldCategoryRender, newCategoryRender);
  console.log('✅ Updated directory category badges with color coding');
} else {
  console.log('⚠️ oldCategoryRender not found');
}

fs.writeFileSync('src/pages/Sacco/index.jsx', code, 'utf8');
console.log('\n🎉 All Sacco page patches applied!');

