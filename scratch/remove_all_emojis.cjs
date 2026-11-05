const fs = require('fs');

// 1. Badge.jsx
let badgePath = 'src/components/ui/Badge.jsx';
if (fs.existsSync(badgePath)) {
  let content = fs.readFileSync(badgePath, 'utf8');
  content = content.replace(/'💉 Vaccination'/g, "'Vaccination'");
  content = content.replace(/'🏥 Treatment'/g, "'Treatment'");
  content = content.replace(/'🔬 Deworming'/g, "'Deworming'");
  content = content.replace(/'👨‍⚕️ Vet Visit'/g, "'Vet Visit'");
  content = content.replace(/'💀 Mortality'/g, "'Mortality'");
  content = content.replace(/'🔴 High'/g, "'High'");
  content = content.replace(/'🟡 Medium'/g, "'Medium'");
  content = content.replace(/'🟢 Low'/g, "'Low'");
  fs.writeFileSync(badgePath, content, 'utf8');
  console.log('✅ Cleaned Badge.jsx');
}

// 2. DataTable.jsx
let dtPath = 'src/components/ui/DataTable.jsx';
if (fs.existsSync(dtPath)) {
  let content = fs.readFileSync(dtPath, 'utf8');
  content = content.replace(/<span className="text-3xl">.*?<\/span>/g, '<span className="text-xs font-semibold uppercase tracking-wider text-slate-500">No Records</span>');
  fs.writeFileSync(dtPath, content, 'utf8');
  console.log('✅ Cleaned DataTable.jsx');
}

// 3. Animals/index.jsx
let animPath = 'src/pages/Animals/index.jsx';
if (fs.existsSync(animPath)) {
  let content = fs.readFileSync(animPath, 'utf8');
  content = content.replace(/🍼\s*Calf/g, 'Calf');
  content = content.replace(/🍼\s*With Calf/g, 'With Calf');
  content = content.replace(/👉\s*Tip:/g, 'Tip:');
  content = content.replace(/🍼\s*Nursing calf attached/g, 'Nursing calf attached');
  content = content.replace(/<span>🍼<\/span>/g, '');
  content = content.replace(/<span className="text-purple-400 text-sm">♀<\/span>/g, '<span className="text-purple-400 text-xs font-bold uppercase">Female</span>');
  content = content.replace(/<span className="text-blue-400 text-sm">♂<\/span>/g, '<span className="text-blue-400 text-xs font-bold uppercase">Male</span>');
  fs.writeFileSync(animPath, content, 'utf8');
  console.log('✅ Cleaned Animals/index.jsx');
}

// 4. Breeding/index.jsx
let breedPath = 'src/pages/Breeding/index.jsx';
if (fs.existsSync(breedPath)) {
  let content = fs.readFileSync(breedPath, 'utf8');
  content = content.replace(/<span className="text-2xl opacity-80">🤰<\/span>/g, '');
  content = content.replace(/<span className="text-2xl opacity-80">🧬<\/span>/g, '');
  content = content.replace(/<span className="text-2xl opacity-80">🐄<\/span>/g, '');
  content = content.replace(/<span className="text-2xl opacity-80">🔥<\/span>/g, '');
  fs.writeFileSync(breedPath, content, 'utf8');
  console.log('✅ Cleaned Breeding/index.jsx');
}

// 5. Finance/index.jsx
let finPath = 'src/pages/Finance/index.jsx';
if (fs.existsSync(finPath)) {
  let content = fs.readFileSync(finPath, 'utf8');
  content = content.replace(/🥛\s*Price \/ Litre/g, 'Price / Litre');
  content = content.replace(/🥛\s*Milk Income/g, 'Milk Income');
  content = content.replace(/📋\s*Expense Details/g, 'Expense Details');
  content = content.replace(/💡\s*Tip:/g, 'Tip:');
  content = content.replace(/✅/g, '');
  content = content.replace(/❌/g, '');
  content = content.replace(/⚠️/g, '');
  fs.writeFileSync(finPath, content, 'utf8');
  console.log('✅ Cleaned Finance/index.jsx');
}

// 6. Milk/index.jsx
let milkPath = 'src/pages/Milk/index.jsx';
if (fs.existsSync(milkPath)) {
  let content = fs.readFileSync(milkPath, 'utf8');
  content = content.replace(/🥛\s*Weekly Milk Production Report/g, 'Weekly Milk Production Report');
  content = content.replace(/🌅\s*Morning/g, 'Morning');
  content = content.replace(/☀️\s*Afternoon/g, 'Afternoon');
  content = content.replace(/🌙\s*Evening/g, 'Evening');
  content = content.replace(/🏷️\s*Identify \/ Name Previous Cows/g, 'Identify / Name Previous Cows');
  content = content.replace(/<span className="text-2xl opacity-80">🥛<\/span>/g, '');
  content = content.replace(/<span className="text-2xl opacity-80">📦<\/span>/g, '');
  content = content.replace(/<span className="text-2xl opacity-80">💎<\/span>/g, '');
  content = content.replace(/<span className="text-2xl opacity-80">💰<\/span>/g, '');
  content = content.replace(/<span className="text-2xl opacity-80">📊<\/span>/g, '');
  content = content.replace(/<span className="text-2xl opacity-80">📉<\/span>/g, '');
  content = content.replace(/<span className="text-2xl opacity-80">🍼<\/span>/g, '');
  content = content.replace(/<span className="text-2xl opacity-80">🗓️<\/span>/g, '');
  fs.writeFileSync(milkPath, content, 'utf8');
  console.log('✅ Cleaned Milk/index.jsx');
}

// 7. Notifications/index.jsx
let notifPath = 'src/pages/Notifications/index.jsx';
if (fs.existsSync(notifPath)) {
  let content = fs.readFileSync(notifPath, 'utf8');
  content = content.replace(/'🔔'/g, "''");
  content = content.replace(/<div className="text-2xl mt-1">\{n\.icon \|\| '.*?'\}<\/div>/g, '');
  fs.writeFileSync(notifPath, content, 'utf8');
  console.log('✅ Cleaned Notifications/index.jsx');
}

// 8. Health/index.jsx
let healthPath = 'src/pages/Health/index.jsx';
if (fs.existsSync(healthPath)) {
  let content = fs.readFileSync(healthPath, 'utf8');
  content = content.replace(/💉/g, '');
  content = content.replace(/🏥/g, '');
  content = content.replace(/🔬/g, '');
  content = content.replace(/👨‍⚕️/g, '');
  fs.writeFileSync(healthPath, content, 'utf8');
  console.log('✅ Cleaned Health/index.jsx');
}

