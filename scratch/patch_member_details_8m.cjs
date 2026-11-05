const fs = require('fs');

let code = fs.readFileSync('src/pages/Sacco/MemberDetailsModal.jsx', 'utf8');
code = code.replace(/\r\n/g, '\n');

const oldUnitSelect = `                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-400 mb-1">Units (1 Unit = 8M)</label>
                  <select className="input-field" value={investorUnits} onChange={e => setInvestorUnits(e.target.value)}>
                    <option value="1">1 Unit (8M)</option>
                    <option value="2">2 Units (16M)</option>
                    <option value="3">3 Units (24M)</option>
                    <option value="4">4 Units (32M)</option>
                    <option value="5">5 Units (40M)</option>
                    <option value="10">10 Units (80M)</option>
                  </select>
                </div>`;

const newUnitSelect = `                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-400 mb-1">Program Unit</label>
                  <div className="input-field bg-slate-900 text-purple-200 font-mono flex items-center justify-between">
                    <span>8,000,000 UGX</span>
                    <span className="text-xs text-purple-400 font-bold">1 Unit</span>
                  </div>
                </div>`;

if (code.includes(oldUnitSelect)) {
  code = code.replace(oldUnitSelect, newUnitSelect);
  code = code.replace('const units = Number(investorUnits) || 1', 'const units = 1');
  code = code.replace('const rawTarget = units * 8000000', 'const rawTarget = 8000000');
  fs.writeFileSync('src/pages/Sacco/MemberDetailsModal.jsx', code, 'utf8');
  console.log('✅ Updated MemberDetailsModal.jsx with locked 8M unit.');
} else {
  console.log('Still not found');
}
