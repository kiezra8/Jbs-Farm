const fs = require('fs');
const file = 'c:/Users/israe/Documents/Jbs-Farm/src/pages/Sacco/MemberDetailsModal.jsx';
let content = fs.readFileSync(file, 'utf8');

// 1. Add FileDown and generateMemberStatementPDF import
if (!content.includes('generateMemberStatementPDF')) {
  content = content.replace(
    "import { format } from 'date-fns'",
    "import { format } from 'date-fns'\nimport { FileDown } from 'lucide-react'\nimport { generateMemberStatementPDF } from '../../utils/memberStatementPdf'"
  );
}

// 2. Add 'Print PDF Statement' button next to the tabs header
const targetTabs = '<div className="flex border-b border-white/10 overflow-x-auto scrollbar-none mb-4">';
const replacementTabs = '<div className="flex items-center justify-between border-b border-white/10 mb-4 pb-1 gap-2 flex-wrap">\n        <div className="flex overflow-x-auto scrollbar-none">';

if (content.includes(targetTabs)) {
  content = content.replace(targetTabs, replacementTabs);
  
  const targetEndTabs = 'onClick={() => setActiveTab(\'history\')} className={`px-4 py-2 text-sm font-semibold border-b-2 flex items-center gap-2 ${activeTab === \'history\' ? \'border-emerald-500 text-emerald-400\' : \'border-transparent text-slate-400 hover:text-white\'}`}><List size={16}/> History</button>\n      </div>';
  
  const replacementEndTabs = `onClick={() => setActiveTab('history')} className={\`px-4 py-2 text-sm font-semibold border-b-2 flex items-center gap-2 \${activeTab === 'history' ? 'border-emerald-500 text-emerald-400' : 'border-transparent text-slate-400 hover:text-white'}\`}><List size={16}/> History</button>
        </div>
        <button type="button" onClick={() => generateMemberStatementPDF({ member, shares: memberShares, savings: memberSavings, investor: memberInvestor, transactions: memberTransactions })} className="btn-secondary text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10 text-xs py-1.5 px-3 flex items-center gap-1.5 shrink-0 mb-1">
          <FileDown size={14} /> Print Statement PDF
        </button>
      </div>`;
  
  content = content.replace(targetEndTabs, replacementEndTabs);
}

fs.writeFileSync(file, content, 'utf8');
console.log('MemberDetailsModal updated with PDF Statement export!');

