const fs = require('fs');
const file = 'c:/Users/israe/Documents/Jbs-Farm/src/components/layout/Topbar.jsx';
let content = fs.readFileSync(file, 'utf8');

// Replace dark inline background on header
const targetHeader = `style={{
        background: 'rgba(2,6,23,0.85)',
        borderColor: 'rgba(255,255,255,0.06)',
        backdropFilter: 'blur(20px)',
      }}`;

const replacementHeader = `style={{
        background: darkMode ? 'rgba(2,6,23,0.85)' : 'rgba(255,255,255,0.95)',
        borderColor: darkMode ? 'rgba(255,255,255,0.06)' : '#e2e8f0',
        backdropFilter: 'blur(20px)',
      }}`;

if (content.includes(targetHeader)) {
  content = content.replace(targetHeader, replacementHeader);
}

// Fix title class string interpolation if bugged
const targetTitle = `className="font-display font-bold text-base font-bold leading-none \${darkMode ? 'text-white' : 'text-slate-900'}"`;
const replacementTitle = `className={\`font-display font-bold text-base leading-none \${darkMode ? 'text-white' : 'text-slate-900'}\`}`;

if (content.includes(targetTitle)) {
  content = content.replace(targetTitle, replacementTitle);
}

fs.writeFileSync(file, content, 'utf8');
console.log('Topbar.jsx updated for light mode!');

