const fs = require('fs');

// 1. Finance/index.jsx
let fin = fs.readFileSync('src/pages/Finance/index.jsx', 'utf8');
fin = fin.replace(/💡\s*To save as PDF:/g, 'Note: To save as PDF:');
fin = fin.replace(/<span className="text-2xl mb-1">📋<\/span>/g, '<FileText size={28} className="text-slate-500 mb-1" />');
fs.writeFileSync('src/pages/Finance/index.jsx', fin, 'utf8');

// 2. Milk/index.jsx
let milk = fs.readFileSync('src/pages/Milk/index.jsx', 'utf8');
milk = milk.replace(/🗓️?\s*Monthly Milk Production Report/g, 'Monthly Milk Production Report');
milk = milk.replace(/🍼\s*To Calves \(L\)/g, 'To Calves (L)');
fs.writeFileSync('src/pages/Milk/index.jsx', milk, 'utf8');

// 3. Sacco/index.jsx
let sacco = fs.readFileSync('src/pages/Sacco/index.jsx', 'utf8');
sacco = sacco.replace(/<button onClick=\{\(\) => setSearchQuery\(''\)\} className="text-xs text-slate-400 hover:text-white">.*?<\/button>/g, '<button onClick={() => setSearchQuery(\'\')} className="text-xs text-slate-400 hover:text-white font-medium">Clear</button>');
sacco = sacco.replace(/✓\s*Banked/g, 'Banked');
sacco = sacco.replace(/⚠\s*Not Banked/g, 'Not Banked');
sacco = sacco.replace(/⚠\s*Not Yet/g, 'Pending');
sacco = sacco.replace(/✓/g, '');
sacco = sacco.replace(/⚠/g, '');
sacco = sacco.replace(/✕/g, 'Clear');
fs.writeFileSync('src/pages/Sacco/index.jsx', sacco, 'utf8');

// 4. Sacco/MemberDetailsModal.jsx
let modal = fs.readFileSync('src/pages/Sacco/MemberDetailsModal.jsx', 'utf8');
modal = modal.replace(/\{isSaving && '.*?'\}/g, "{isSaving && '(Core)'}");
modal = modal.replace(/\{paid \? '.*?' : '.*?'\}/g, "{paid ? 'PAID' : 'DUE'}");
modal = modal.replace(/Nill\s*✓/g, 'Nill (Cleared)');
modal = modal.replace(/✓/g, '');
modal = modal.replace(/✗/g, '');
fs.writeFileSync('src/pages/Sacco/MemberDetailsModal.jsx', modal, 'utf8');

console.log('✅ Polished all text and symbols');

