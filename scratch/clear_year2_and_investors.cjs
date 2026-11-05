const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://hkdcfkmtdlmslhasrnhv.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhrZGNma210ZGxtc2xoYXNybmh2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQxMDE2MDEsImV4cCI6MjA5OTY3NzYwMX0.TB27Z8U-xipyyHvOzxfk3ry0wk53mL7lN6j0824JGqQ';
const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function cleanOnlyYear1() {
  console.log('--- Clearing Investment Club & Year 2 from Supabase so ONLY Year 1 exists ---');
  
  // 1. Clear all investors
  await sb.from('saccoInvestors').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  console.log('✅ Cleared saccoInvestors (now 0)');

  // 2. Clear Year 2 savings (year: '2026-2027')
  await sb.from('saccoYearlySavings').delete().eq('year', '2026-2027');
  console.log('✅ Cleared Year 2 yearly savings (year: 2026-2027)');

  // 3. Delete pure Year 2 members and pure Investment members
  await sb.from('saccoMembers').delete().eq('sheetSource', 'Financial Year 2');
  await sb.from('saccoMembers').delete().eq('sheetSource', 'INVESTMENT PHASE');
  await sb.from('saccoMembers').delete().eq('sheetSource', 'JUNE MEMBERSHIP');
  console.log('✅ Removed pure Year 2 and pure Investment members');

  // 4. Update remaining members: sheetSource -> 'Financial Year 1', category -> ['Saving Member']
  const { data: remainingMembers } = await sb.from('saccoMembers').select('*');
  console.log(`Remaining Year 1 members: ${remainingMembers?.length}`);

  for (const m of remainingMembers || []) {
    await sb.from('saccoMembers').update({
      sheetSource: 'Financial Year 1',
      category: ['Saving Member']
    }).eq('id', m.id);
  }
  console.log('✅ Updated all remaining members to strictly Financial Year 1 saving members');

  // Verify
  const { count: mCount } = await sb.from('saccoMembers').select('*', { count: 'exact', head: true });
  const { count: yCount } = await sb.from('saccoYearlySavings').select('*', { count: 'exact', head: true });
  const { count: iCount } = await sb.from('saccoInvestors').select('*', { count: 'exact', head: true });

  console.log('\n--- Current Supabase State ---');
  console.log('Members (Year 1 only):', mCount);
  console.log('Yearly Savings (Year 1 only):', yCount);
  console.log('Investors (should be 0):', iCount);
}

cleanOnlyYear1().catch(console.error);

