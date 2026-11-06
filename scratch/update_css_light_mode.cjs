const fs = require('fs');
const file = 'c:/Users/israe/Documents/Jbs-Farm/src/index.css';
let content = fs.readFileSync(file, 'utf8');

const target = `.light {
  --color-bg-primary: #f1f5f9;
  --color-bg-secondary: #ffffff;
  --color-bg-card: #ffffff;
  --color-border: rgba(0,0,0,0.08);
  --color-text-primary: #0f172a;
  --color-text-secondary: #64748b;
}`;

const replacement = `.light {
  --color-bg-primary: #f8fafc;
  --color-bg-secondary: #ffffff;
  --color-bg-card: #ffffff;
  --color-border: rgba(0,0,0,0.12);
  --color-text-primary: #000000;
  --color-text-secondary: #1e293b;
  --color-accent-green: #15803d;
  --color-accent-blue: #1d4ed8;
}

/* Light mode high-contrast polish with deep black, rich greens, and crisp blues */
.light body {
  color: #000000 !important;
  background-color: #f8fafc !important;
}

.light h1, .light h2, .light h3, .light h4, .light h5, .light h6,
.light .text-white, .light .font-bold {
  color: #000000 !important;
}

.light .text-slate-400, .light .text-slate-500 {
  color: #334155 !important;
}

.light .text-slate-300, .light .text-slate-200 {
  color: #0f172a !important;
}

.light .text-emerald-400, .light .text-green-400 {
  color: #15803d !important;
  font-weight: 600;
}

.light .text-blue-400, .light .text-indigo-400, .light .text-cyan-400 {
  color: #1d4ed8 !important;
  font-weight: 600;
}

.light .text-purple-400, .light .text-purple-300 {
  color: #6b21a8 !important;
  font-weight: 600;
}

.light .glass-card {
  background: #ffffff !important;
  border-color: #e2e8f0 !important;
  box-shadow: 0 4px 20px -2px rgba(0, 0, 0, 0.06), 0 2px 6px -1px rgba(0, 0, 0, 0.04) !important;
}

.light .border-white\\/10, .light .border-white\\/5 {
  border-color: #e2e8f0 !important;
}

.light .bg-white\\/5, .light .bg-white\\/10 {
  background-color: #f1f5f9 !important;
}

.light .input-field {
  background-color: #ffffff !important;
  border-color: #cbd5e1 !important;
  color: #000000 !important;
  font-weight: 500;
}

.light .input-field:focus {
  border-color: #16a34a !important;
  box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.15) !important;
}

.light select.input-field option {
  background: #ffffff !important;
  color: #000000 !important;
}`;

if (content.includes(target)) {
  content = content.replace(target, replacement);
  fs.writeFileSync(file, content, 'utf8');
  console.log('index.css updated with crisp light mode styles!');
} else {
  console.log('Target not found or already updated.');
}

