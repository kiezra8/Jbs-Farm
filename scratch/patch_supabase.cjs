const fs = require('fs');
let content = fs.readFileSync('src/services/supabaseSyncEngine.js', 'utf8');

const target = `          if (dexieTable === 'saccoMembers' && typeof cleanRecord.category === 'string') {
            cleanRecord.category = [cleanRecord.category]
          }
          return cleanRecord`;

const replacement = `          if (dexieTable === 'saccoMembers' && typeof cleanRecord.category === 'string') {
            cleanRecord.category = [cleanRecord.category]
          }
          if (dexieTable === 'saccoYearlySavings') {
            const allowedCols = ['id', 'memberId', 'year', 'jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec', 'total', 'createdAt']
            for (const k of Object.keys(cleanRecord)) {
              if (!allowedCols.includes(k)) delete cleanRecord[k]
            }
          }
          return cleanRecord`;

// Handle possible CRLF or LF differences
const normalizedContent = content.replace(/\r\n/g, '\n');
const normalizedTarget = target.replace(/\r\n/g, '\n');
const normalizedReplacement = replacement.replace(/\r\n/g, '\n');

if (normalizedContent.includes(normalizedTarget)) {
  const updated = normalizedContent.replace(normalizedTarget, normalizedReplacement);
  // Restore original CRLF if original had CRLF
  const finalContent = content.includes('\r\n') ? updated.replace(/\n/g, '\r\n') : updated;
  fs.writeFileSync('src/services/supabaseSyncEngine.js', finalContent, 'utf8');
  console.log('✅ Updated supabaseSyncEngine.js successfully');
} else {
  console.log('⚠️ Target not found in supabaseSyncEngine.js');
}

