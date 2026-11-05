const { createClient } = require('@supabase/supabase-js')

const url = 'https://hkdcfkmtdlmslhasrnhv.supabase.co'
const key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhrZGNma210ZGxtc2xoYXNybmh2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQxMDE2MDEsImV4cCI6MjA5OTY3NzYwMX0.TB27Z8U-xipyyHvOzxfk3ry0wk53mL7lN6j0824JGqQ'

async function checkSupabase() {
  const sb = createClient(url, key)
  
  const { data: inv, error: errInv } = await sb.from('saccoInvestors').select('*')
  console.log('saccoInvestors in Supabase:', inv ? inv.length : 0, errInv ? errInv.message : '')
  if (inv && inv.length > 0) {
    console.log('Sample investor:', inv[0])
  }

  const { data: mem, error: errMem } = await sb.from('saccoMembers').select('id, name, sheetSource')
  console.log('saccoMembers in Supabase:', mem ? mem.length : 0, errMem ? errMem.message : '')
  if (mem) {
    const y1 = mem.filter(m => m.sheetSource === 'Financial Year 1')
    const y2 = mem.filter(m => m.sheetSource === 'Financial Year 2')
    console.log('Year 1 members count:', y1.length)
    console.log('Year 2 members count:', y2.length)
  }

  const { data: tx, error: errTx } = await sb.from('saccoTransactions').select('*')
  console.log('saccoTransactions in Supabase:', tx ? tx.length : 0, errTx ? errTx.message : '')
}

checkSupabase()
