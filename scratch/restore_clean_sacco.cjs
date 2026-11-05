const fs = require('fs');
const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://hkdcfkmtdlmslhasrnhv.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhrZGNma210ZGxtc2xoYXNybmh2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQxMDE2MDEsImV4cCI6MjA5OTY3NzYwMX0.TB27Z8U-xipyyHvOzxfk3ry0wk53mL7lN6j0824JGqQ';
const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const seed = JSON.parse(fs.readFileSync('src/db/sacco_seed.json', 'utf8'));

async function restore() {
  console.log('--- Cleaning mixed-up SACCO data from Supabase ---');
  await sb.from('saccoInvestors').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await sb.from('saccoYearlySavings').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await sb.from('saccoShares').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await sb.from('saccoSavings').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await sb.from('saccoMembers').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  console.log('✅ Cleared old mixed-up records.');

  console.log('--- Inserting clean members (568) ---');
  for (let i = 0; i < seed.members.length; i += 200) {
    const chunk = seed.members.slice(i, i + 200);
    const { error } = await sb.from('saccoMembers').insert(chunk);
    if (error) console.error('Members chunk error:', error);
  }

  console.log('--- Inserting clean shares (568) ---');
  for (let i = 0; i < seed.shares.length; i += 200) {
    const chunk = seed.shares.slice(i, i + 200);
    const { error } = await sb.from('saccoShares').insert(chunk);
    if (error) console.error('Shares chunk error:', error);
  }

  console.log('--- Inserting clean savings (568) ---');
  for (let i = 0; i < seed.savings.length; i += 200) {
    const chunk = seed.savings.slice(i, i + 200);
    const { error } = await sb.from('saccoSavings').insert(chunk);
    if (error) console.error('Savings chunk error:', error);
  }

  console.log('--- Inserting clean yearly savings (521) ---');
  const allowedYearly = ['id', 'memberId', 'year', 'jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec', 'total', 'createdAt'];
  const cleanYearly = seed.yearlySavings.map(y => {
    const c = {};
    for (const k of allowedYearly) if (y[k] !== undefined) c[k] = y[k];
    return c;
  });
  for (let i = 0; i < cleanYearly.length; i += 200) {
    const chunk = cleanYearly.slice(i, i + 200);
    const { error } = await sb.from('saccoYearlySavings').insert(chunk);
    if (error) console.error('Yearly chunk error:', error);
  }

  console.log('--- Inserting clean genuine investors (125) ---');
  for (let i = 0; i < seed.investors.length; i += 200) {
    const chunk = seed.investors.slice(i, i + 200);
    const { error } = await sb.from('saccoInvestors').insert(chunk);
    if (error) console.error('Investors chunk error:', error);
  }

  console.log('✅ Clean restore in Supabase complete!');
}

restore().catch(console.error);

