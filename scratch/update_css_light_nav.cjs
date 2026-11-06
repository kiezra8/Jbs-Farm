const fs = require('fs');
const file = 'c:/Users/israe/Documents/Jbs-Farm/src/index.css';
let content = fs.readFileSync(file, 'utf8');

const extraStyles = `
/* Light mode complete navigation & full system polish */
.light aside,
.light header {
  background-color: #ffffff !important;
  border-color: #e2e8f0 !important;
}

.light .sidebar-link {
  color: #334155 !important;
}

.light .sidebar-link:hover {
  background-color: #f1f5f9 !important;
  color: #000000 !important;
}

.light .sidebar-link.active {
  background: linear-gradient(135deg, rgba(22,163,74,0.15), rgba(22,163,74,0.08)) !important;
  color: #15803d !important;
  font-weight: 600;
}

.light .text-slate-900, .light .text-slate-800, .light .text-slate-700 {
  color: #0f172a !important;
}

.light main {
  background-color: #f8fafc !important;
}

.light table thead tr {
  background-color: #f1f5f9 !important;
}

.light table th {
  color: #1e293b !important;
  font-weight: 700;
  border-color: #e2e8f0 !important;
}

.light table td {
  border-color: #f1f5f9 !important;
  color: #0f172a !important;
}

.light tr:hover td {
  background-color: #f8fafc !important;
}
`;

if (!content.includes('/* Light mode complete navigation & full system polish */')) {
  content += extraStyles;
  fs.writeFileSync(file, content, 'utf8');
  console.log('index.css updated with full light mode navigation support!');
} else {
  console.log('Already present in index.css');
}

