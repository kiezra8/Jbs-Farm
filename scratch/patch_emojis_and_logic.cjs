const fs = require('fs');

// ─── 1. REMOVE ALL EMOJIS from Sacco/index.jsx ───────────────────────────────
let sacco = fs.readFileSync('src/pages/Sacco/index.jsx', 'utf8');

// Remove emoji characters (broad unicode emoji range + specific ones used)
sacco = sacco.replace(/[\u{1F300}-\u{1FFFF}]/gu, '');  // all emoji blocks
sacco = sacco.replace(/✅/g, '');
sacco = sacco.replace(/⚠️/g, '');
sacco = sacco.replace(/🌱\s*/g, '');
sacco = sacco.replace(/💰\s*/g, '');
sacco = sacco.replace(/📈\s*/g, '');
sacco = sacco.replace(/🎉\s*/g, '');

// Also remove emoji from text strings like '🌱 New Farmer' -> 'New Farmer'
// and '💰 Money Maker' -> 'Money Maker'
sacco = sacco.replace(/'🌱 New Farmer'/g, "'New Farmer'");
sacco = sacco.replace(/'💰 Money Maker'/g, "'Money Maker'");
sacco = sacco.replace(/'📈 '/g, "''");

// Fix filter pill labels
sacco = sacco.replace(/{ label: '🌱 New Farmers'/g, "{ label: 'New Farmers'");
sacco = sacco.replace(/{ label: '💰 Money Makers'/g, "{ label: 'Money Makers'");

// Fix badge icon function — remove emoji returns, return ''
sacco = sacco.replace(
  `const badgeIcon = (c) => {
        if (c === 'New Farmer') return '🌱 '
        if (c === 'Money Maker') return '💰 '
        if (c === 'Investor') return '📈 '
        return ''
      }`,
  `const badgeIcon = (c) => ''`
);

// ─── 2. FIX INVESTOR TYPE LOGIC ───────────────────────────────────────────────
// The "Investor" badge in category is redundant — every investor IS an investor.
// Keep only the specific type badge (Money Maker or New Farmer).
// Also in the directory, don't show "Investor" as separate badge if type is shown.

sacco = sacco.replace(
  `const badgeColor = (c) => {
        if (c === 'New Farmer') return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25'
        if (c === 'Money Maker') return 'bg-amber-500/15 text-amber-300 border-amber-500/25'
        if (c === 'Investor') return 'bg-purple-500/15 text-purple-400 border-purple-500/25'
        return 'bg-slate-500/10 text-slate-400 border-slate-500/20'
      }`,
  `const badgeColor = (c) => {
        if (c === 'New Farmer') return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25'
        if (c === 'Money Maker') return 'bg-amber-500/15 text-amber-300 border-amber-500/25'
        if (c === 'Investor') return 'bg-purple-500/15 text-purple-400 border-purple-500/25'
        if (c === 'Saving Member') return 'bg-blue-500/10 text-blue-400 border-blue-500/20'
        return 'bg-slate-500/10 text-slate-400 border-slate-500/20'
      }`
);

// Remove 'Investor' from category display (it's redundant when Money Maker or New Farmer is shown)
sacco = sacco.replace(
  `{cats.map(c => (
            <span key={c} className={\`px-2 py-0.5 rounded-full text-[9px] font-medium border \${badgeColor(c)}\`}>{badgeIcon(c)}{c}</span>
          ))}`,
  `{cats.filter(c => c !== 'Investor').map(c => (
            <span key={c} className={\`px-2 py-0.5 rounded-full text-[9px] font-medium border \${badgeColor(c)}\`}>{c}</span>
          ))}`
);

// In investor type column badge: show clean text without emojis
sacco = sacco.replace(
  `{isNewFarmer ? '?? New Farmer' : '?? Money Maker'}`,
  `{isNewFarmer ? 'New Farmer' : 'Money Maker'}`
);
// Also handle if it's the actual emoji version
sacco = sacco.replace(
  `{isNewFarmer ? ' New Farmer' : ' Money Maker'}`,
  `{isNewFarmer ? 'New Farmer' : 'Money Maker'}`
);

// Fix investor modal type selector text
sacco = sacco.replace(`<span className="font-bold text-sm text-amber-300"> Money Maker</span>`, `<span className="font-bold text-sm text-amber-300">Money Maker</span>`);
sacco = sacco.replace(`<span className="font-bold text-sm text-emerald-300"> New Farmer</span>`, `<span className="font-bold text-sm text-emerald-300">New Farmer</span>`);

// ─── 3. HIDE IMPORT BUTTON when data already loaded ──────────────────────────
// Replace the top-level Import Excel button to show contextual message
sacco = sacco.replace(
  `        <div className="flex gap-2 w-full sm:w-auto flex-wrap items-center">
          <button 
            onClick={() => universalExcelRef.current?.click()} 
            className="btn-secondary text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5 py-1.5 px-3 text-xs"
            title="Import any Financial Year 1, Year 2, or Investment Excel file"
          >
            <Upload size={14} /> Import Excel File
          </button>
        </div>`,
  `        <div className="flex gap-2 w-full sm:w-auto flex-wrap items-center">
          <button 
            onClick={() => universalExcelRef.current?.click()} 
            className="btn-secondary text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5 py-1.5 px-3 text-xs"
            title="Import a Financial Year 1, Year 2, or Investment Excel file to merge/update data"
          >
            <Upload size={14} /> {members.length > 0 ? 'Update from Excel' : 'Import Excel File'}
          </button>
        </div>`
);

fs.writeFileSync('src/pages/Sacco/index.jsx', sacco, 'utf8');
console.log('✅ Sacco/index.jsx: emojis removed, investor logic fixed, import button improved');

// ─── 4. REMOVE EMOJIS from Sacco/MemberDetailsModal.jsx ─────────────────────
let modal = fs.readFileSync('src/pages/Sacco/MemberDetailsModal.jsx', 'utf8');
modal = modal.replace(/[\u{1F300}-\u{1FFFF}]/gu, '');
modal = modal.replace(/✅/g, '');
modal = modal.replace(/⚠️/g, '');
fs.writeFileSync('src/pages/Sacco/MemberDetailsModal.jsx', modal, 'utf8');
console.log('✅ MemberDetailsModal.jsx: emojis removed');

