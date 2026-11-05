const fs = require('fs');
let css = fs.readFileSync('src/index.css', 'utf8').replace(/\r\n/g, '\n');

// Find and replace the light mode section
const target = `/* \u2500\u2500\u2500 Light Mode Overrides \u2500\u2500\u2500 */
.light body { background-color: #f1f5f9; }
.light .glass-card {
  background: rgba(255,255,255,0.85);
  border-color: rgba(0,0,0,0.06);
  box-shadow: 0 4px 24px rgba(0,0,0,0.06);
}
.light .btn-secondary { background: rgba(0,0,0,0.05); border-color: rgba(0,0,0,0.1); color: #0f172a; }
.light .sidebar-link { color: #64748b; }
.light .sidebar-link:hover { background: rgba(0,0,0,0.05); color: #0f172a; }
.light .input-field { background: rgba(0,0,0,0.04); border-color: rgba(0,0,0,0.1); color: #0f172a; }`;

// Try a broader match since there might be weird chars in the comment
const lightModeIdx = css.indexOf('.light body { background-color: #f1f5f9; }');
if (lightModeIdx === -1) {
  console.log('Looking for alternate pattern...');
  // find section by scanning
  const lines = css.split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes('Light Mode Overrides')) {
      console.log('Found at line', i, ':', lines[i]);
      break;
    }
  }
} else {
  console.log('Found light mode at index', lightModeIdx);
  // Find the ending of the light mode section (before "Notification dot")
  const endMarker = '\n\n/* \u2500\u2500\u2500 Notification dot \u2500\u2500\u2500 */';
  const endIdx = css.indexOf(endMarker, lightModeIdx);
  
  const startOfSection = css.lastIndexOf('\n/* ', lightModeIdx) + 1;
  
  console.log('Section from', startOfSection, 'to', endIdx);
  
  const lightModeReplacement = `/* \u2500\u2500\u2500 Light Mode Overrides \u2500\u2500\u2500 */
.light body {
  background-color: #f8fafc;
}

/* Cards */
.light .glass-card {
  background: #ffffff;
  border-color: rgba(15,23,42,0.08);
  box-shadow: 0 1px 3px rgba(15,23,42,0.08), 0 4px 16px rgba(15,23,42,0.04);
}
.light .glass-card-hover:hover {
  background: #ffffff;
  box-shadow: 0 4px 16px rgba(15,23,42,0.12);
}

/* Buttons */
.light .btn-secondary {
  background: #f1f5f9;
  border-color: rgba(15,23,42,0.12);
  color: #334155;
}
.light .btn-secondary:hover {
  background: #e2e8f0;
  color: #0f172a;
}

/* Sidebar */
.light .sidebar-link { color: #64748b; }
.light .sidebar-link:hover { background: #f1f5f9; color: #0f172a; }
.light .sidebar-link.active {
  background: linear-gradient(135deg, rgba(34,197,94,0.12), rgba(34,197,94,0.06));
  color: #15803d;
  box-shadow: inset 0 0 0 1px rgba(34,197,94,0.25);
}

/* Inputs */
.light .input-field {
  background: #f8fafc;
  border-color: rgba(15,23,42,0.14);
  color: #0f172a;
}
.light .input-field:focus {
  background: #ffffff;
  border-color: rgba(34,197,94,0.5);
  box-shadow: 0 0 0 3px rgba(34,197,94,0.1);
}
.light .input-field::placeholder { color: #94a3b8; }

/* Search bars and inner panels */
.light [style*="background: rgba(15,23,42"], 
.light .bg-slate-900\\/80, .light .bg-slate-900\\/60 {
  background: rgba(241,245,249,0.9) !important;
}

/* Faint white/dark surface swaps */
.light [class*="bg-white\\/5"] { background: rgba(15,23,42,0.03) !important; }
.light [class*="bg-white\\/8"] { background: rgba(15,23,42,0.04) !important; }
.light [class*="bg-white\\/10"] { background: rgba(15,23,42,0.05) !important; }
.light [class*="border-white\\/10"] { border-color: rgba(15,23,42,0.08) !important; }

/* Dropdown options */
.light select option { background: #ffffff; color: #0f172a; }

/* Scrollbar */
.light ::-webkit-scrollbar-track { background: #f1f5f9; }
.light ::-webkit-scrollbar-thumb { background: rgba(15,23,42,0.15); }
.light ::-webkit-scrollbar-thumb:hover { background: rgba(15,23,42,0.25); }`;

  const before = css.slice(0, startOfSection);
  const after = endIdx !== -1 ? css.slice(endIdx) : css.slice(startOfSection + (css.slice(startOfSection).indexOf('\n\n/* ─── Notification') ));
  
  const updated = before + lightModeReplacement + (endIdx !== -1 ? css.slice(endIdx) : '');
  fs.writeFileSync('src/index.css', updated, 'utf8');
  console.log('✅ Light mode CSS updated successfully!');
}

