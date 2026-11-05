const fs = require('fs');
let code = fs.readFileSync('src/pages/Sacco/index.jsx', 'utf8');

// 1. Remove the dividend / EXPECTED RETURNS column from investorColumns
const dividendRegex = /\{\s*key:\s*'dividend'[\s\S]*?\}\s*,\s*/;
if (dividendRegex.test(code)) {
  code = code.replace(dividendRegex, '');
  console.log('✅ Removed EXPECTED RETURNS column');
} else {
  console.log('⚠️ dividend column not found by regex');
}

// 2. Simplify the Investor Type Selector in the modal (remove 350000 and cow mentions)
const modalSelectorTarget = `          {/* Investor Type Selector */}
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
                  <span className="font-bold text-sm text-amber-300">Money Maker</span>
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
                  <span className="font-bold text-sm text-emerald-300">New Farmer</span>
                </div>
                <p className="text-[10px] text-slate-400">Livestock dividend • 1 cow per 8M invested/year</p>
              </button>
            </div>
          </div>`;

const modalSelectorReplacement = `          {/* Investor Type Selector */}
          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-2">INVESTOR TYPE *</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setInvestorForm(p => ({ ...p, investorType: 'Money Maker' }))}
                className={\`p-3 rounded-xl border-2 transition-all flex items-center justify-center gap-2 \${
                  investorForm.investorType !== 'New Farmer'
                    ? 'border-amber-500/50 bg-amber-500/10 shadow-lg shadow-amber-500/5'
                    : 'border-white/10 bg-white/5 hover:border-amber-500/30'
                }\`}
              >
                <Banknote size={16} className="text-amber-400" />
                <span className="font-bold text-sm text-amber-300">Money Maker</span>
              </button>
              <button
                type="button"
                onClick={() => setInvestorForm(p => ({ ...p, investorType: 'New Farmer' }))}
                className={\`p-3 rounded-xl border-2 transition-all flex items-center justify-center gap-2 \${
                  investorForm.investorType === 'New Farmer'
                    ? 'border-emerald-500/50 bg-emerald-500/10 shadow-lg shadow-emerald-500/5'
                    : 'border-white/10 bg-white/5 hover:border-emerald-500/30'
                }\`}
              >
                <Sprout size={16} className="text-emerald-400" />
                <span className="font-bold text-sm text-emerald-300">New Farmer</span>
              </button>
            </div>
          </div>`;

const normCode = code.replace(/\r\n/g, '\n');
const normTarget = modalSelectorTarget.replace(/\r\n/g, '\n');
const normRepl = modalSelectorReplacement.replace(/\r\n/g, '\n');

if (normCode.includes(normTarget)) {
  code = normCode.replace(normTarget, normRepl);
  console.log('✅ Simplified Investor Type modal selector');
} else {
  console.log('⚠️ modalSelectorTarget not found');
}

fs.writeFileSync('src/pages/Sacco/index.jsx', code, 'utf8');

