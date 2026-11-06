const fs = require('fs');
const file = 'c:/Users/israe/Documents/Jbs-Farm/src/components/layout/Sidebar.jsx';
let content = fs.readFileSync(file, 'utf8');

// Replace dark inline background on motion.aside
const targetAside = `style={{
          background: 'linear-gradient(180deg, #0f172a 0%, #020617 100%)',
          borderColor: 'rgba(255,255,255,0.06)',
        }}`;

const replacementAside = `style={{
          background: darkMode ? 'linear-gradient(180deg, #0f172a 0%, #020617 100%)' : '#ffffff',
          borderColor: darkMode ? 'rgba(255,255,255,0.06)' : '#e2e8f0',
        }}`;

if (content.includes(targetAside)) {
  content = content.replace(targetAside, replacementAside);
}

fs.writeFileSync(file, content, 'utf8');
console.log('Sidebar.jsx updated for light mode!');

