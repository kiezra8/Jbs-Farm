const fs = require('fs');

let saccoCode = fs.readFileSync('src/pages/Sacco/index.jsx', 'utf8');

// Target the Program Amount section in Modal 3
const oldProgramSection = `          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">PROGRAM AMOUNT (UGX)</label>
              <input
                required
                type="number"
                step="500000"
                className="input-field w-full font-mono text-purple-300"
                value={investorForm.programAmount || ''}
                onChange={e => updateInvestorField('programAmount', e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">PAID (UGX)</label>
              <input
                required
                type="number"
                step="100000"
                className="input-field w-full font-mono text-emerald-300 font-bold"
                value={investorForm.investmentAmount || ''}
                onChange={e => updateInvestorField('investmentAmount', e.target.value)}
              />
            </div>
          </div>`;

const newProgramSection = `          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1.5">TARGET PROGRAM AMOUNT (UGX) *</label>
            <div className="grid grid-cols-3 gap-2 mb-2">
              <button
                type="button"
                onClick={() => updateInvestorField('programAmount', 8000000)}
                className={\`py-2 px-2 rounded-xl text-xs font-bold border transition-all text-center \${
                  Number(investorForm.programAmount) === 8000000
                    ? 'bg-purple-500/20 border-purple-500 text-purple-200 shadow-md shadow-purple-950/40'
                    : 'bg-white/5 border-white/10 text-slate-400 hover:text-white hover:bg-white/10'
                }\`}
              >
                <span className="block text-sm">8,000,000</span>
                <span className="text-[10px] font-normal text-slate-400">1 Unit / Single</span>
              </button>
              <button
                type="button"
                onClick={() => updateInvestorField('programAmount', 16000000)}
                className={\`py-2 px-2 rounded-xl text-xs font-bold border transition-all text-center \${
                  Number(investorForm.programAmount) === 16000000
                    ? 'bg-purple-500/20 border-purple-500 text-purple-200 shadow-md shadow-purple-950/40'
                    : 'bg-white/5 border-white/10 text-slate-400 hover:text-white hover:bg-white/10'
                }\`}
              >
                <span className="block text-sm">16,000,000</span>
                <span className="text-[10px] font-normal text-slate-400">2 Units / Double</span>
              </button>
              <button
                type="button"
                onClick={() => updateInvestorField('programAmount', 4000000)}
                className={\`py-2 px-2 rounded-xl text-xs font-bold border transition-all text-center \${
                  Number(investorForm.programAmount) === 4000000
                    ? 'bg-purple-500/20 border-purple-500 text-purple-200 shadow-md shadow-purple-950/40'
                    : 'bg-white/5 border-white/10 text-slate-400 hover:text-white hover:bg-white/10'
                }\`}
              >
                <span className="block text-sm">4,000,000</span>
                <span className="text-[10px] font-normal text-slate-400">Paired (50% Share)</span>
              </button>
            </div>
            <input
              required
              type="number"
              step="500000"
              className="input-field w-full font-mono text-purple-300 text-xs"
              value={investorForm.programAmount || ''}
              onChange={e => updateInvestorField('programAmount', e.target.value)}
              placeholder="Or enter custom target amount..."
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">AMOUNT PAID (UGX) *</label>
            <input
              required
              type="number"
              step="100000"
              className="input-field w-full font-mono text-emerald-300 font-bold"
              value={investorForm.investmentAmount || ''}
              onChange={e => updateInvestorField('investmentAmount', e.target.value)}
              placeholder="Total amount paid to date..."
            />
          </div>`;

if (saccoCode.includes(oldProgramSection)) {
  saccoCode = saccoCode.replace(oldProgramSection, newProgramSection);
}

// Add the explanatory note before submit buttons
const oldSubmitSection = `          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setIsInvestorModalOpen(false)} className="btn-secondary py-2 px-4 text-xs">
              Cancel
            </button>
            <button type="submit" className="btn-primary py-2 px-5 text-xs">
              {editingInvestor ? 'Save Changes' : 'Add Investor'}
            </button>
          </div>`;

const newSubmitSection = `          <div className="p-3 bg-slate-800/40 rounded-xl border border-white/5 text-[11px] text-slate-400 space-y-1">
            <span className="font-semibold text-slate-300 block">SACCO vs Investment Club Integrity:</span>
            <span>Investment Club targets (8M, 16M, or 4M paired) are dedicated to the cattle program. Investors do NOT pay 50,000 UGX SACCO admin fees or monthly savings unless they are registered members in Financial Year 1 or 2.</span>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setIsInvestorModalOpen(false)} className="btn-secondary py-2 px-4 text-xs">
              Cancel
            </button>
            <button type="submit" className="btn-primary py-2 px-5 text-xs">
              {editingInvestor ? 'Save Changes' : 'Add Investor'}
            </button>
          </div>`;

if (saccoCode.includes(oldSubmitSection)) {
  saccoCode = saccoCode.replace(oldSubmitSection, newSubmitSection);
}

fs.writeFileSync('src/pages/Sacco/index.jsx', saccoCode, 'utf8');
console.log('✅ Added Target Presets (8M, 16M, 4M) and clarity notice to Investor Modal!');

