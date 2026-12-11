// Copy all farm records from Firebase into Supabase, then verify every record.
//
// Before running: execute supabase/farm_tables_schema.sql in the Supabase SQL editor.
//
// Usage (from the project root):
//   node scratch/migrate_firebase_to_supabase.mjs <backup.json>          migrate from a saved export
//   node scratch/migrate_firebase_to_supabase.mjs <backup.json> --fresh  re-read Firestore first, save it to <backup.json>, then migrate
//   node scratch/migrate_firebase_to_supabase.mjs <backup.json> --verify only compare, write nothing
//
// Safe to re-run: rows are upserted by id, nothing is deleted in Supabase or Firebase.

import fs from 'fs'
import { createClient } from '@supabase/supabase-js'
import { FARM_TABLES, FARM_TABLE_NAMES, toFarmRow, fromFarmRow } from '../src/services/farmTables.js'

const [, , backupPath, flag] = process.argv
if (!backupPath) { console.error('Give the backup JSON path.'); process.exit(1) }

for (const line of fs.readFileSync('.env', 'utf8').split(/\r?\n/)) {
  const i = line.indexOf('=')
  if (i > 0) process.env[line.slice(0, i).trim()] = line.slice(i + 1).trim()
}
const sb = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY)

async function freshExport() {
  const { initializeApp } = await import('firebase/app')
  const { getFirestore, collection, getDocs } = await import('firebase/firestore')
  const app = initializeApp({ apiKey: 'AIzaSyBtBDImA3JxW6drta2qG8Kacx4lk7yG85M', authDomain: 'erands-guy.firebaseapp.com', projectId: 'erands-guy' })
  const fsdb = getFirestore(app)
  const out = fs.existsSync(backupPath) ? JSON.parse(fs.readFileSync(backupPath, 'utf8')) : {}
  for (const c of [...FARM_TABLE_NAMES, 'settings']) {
    const snap = await getDocs(collection(fsdb, c))
    out[c] = snap.docs.map(d => ({ __docId: d.id, ...d.data() })).filter(r => r.id !== '_placeholder')
    console.log(`  read ${c}: ${out[c].length}`)
  }
  fs.writeFileSync(backupPath, JSON.stringify(out, null, 1))
  return out
}

async function readAll(table) {
  const rows = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from(table).select('*').order('id').range(from, from + 999)
    if (error) throw new Error(`${table}: ${error.message}`)
    rows.push(...data)
    if (data.length < 1000) return rows
  }
}

// Compare the record the app will get back with the original Firebase record
function sameRecord(table, original, restored) {
  const cols = FARM_TABLES[table]
  const a = { ...original }; delete a.__docId
  const keys = new Set([...Object.keys(a), ...Object.keys(restored)])
  for (const k of keys) {
    let x = a[k], y = restored[k]
    if (x === null || x === undefined) { if (y === null || y === undefined) continue }
    if (cols[k] === 'ts' && typeof x === 'string' && typeof y === 'string') { x = Date.parse(x); y = Date.parse(y) }
    if (k === 'id') x = String(x)
    if (JSON.stringify(x) !== JSON.stringify(y)) return `${k}: ${JSON.stringify(x)} -> ${JSON.stringify(y)}`
  }
  return null
}

const source = flag === '--fresh' ? await freshExport() : JSON.parse(fs.readFileSync(backupPath, 'utf8'))
let problems = 0

for (const table of FARM_TABLE_NAMES) {
  const records = source[table] || []
  if (flag !== '--verify' && records.length) {
    const rows = records.map(r => toFarmRow(table, r)).filter(Boolean)
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await sb.from(table).upsert(rows.slice(i, i + 500), { onConflict: 'id' })
      if (error) { console.error(`✗ ${table}: upsert failed: ${error.message}`); process.exit(1) }
    }
  }

  const remote = await readAll(table)
  const byId = new Map(remote.map(r => [r.id, fromFarmRow(table, r)]))
  const missing = records.filter(r => !byId.has(String(r.id)))
  const diffs = []
  for (const r of records) {
    const got = byId.get(String(r.id))
    if (!got) continue
    const d = sameRecord(table, r, got)
    if (d) diffs.push(`${r.id} ${d}`)
  }
  const extraRows = remote.filter(r => r.extra && Object.keys(r.extra).length).length
  let line = `${missing.length || diffs.length ? '✗' : '✓'} ${table}: firebase ${records.length}, supabase ${remote.length}`
  if (table === 'milkRecords') {
    const sum = rs => rs.reduce((s, r) => s + (Number(r.amount) || 0), 0)
    line += `, litres firebase ${sum(records).toFixed(1)} / supabase ${sum([...byId.values()]).toFixed(1)}`
  }
  if (extraRows) line += `, ${extraRows} rows keep odd values in "extra"`
  console.log(line)
  if (missing.length) console.log(`   missing ids: ${missing.slice(0, 10).map(r => r.id).join(', ')}`)
  diffs.slice(0, 10).forEach(d => console.log(`   differs: ${d}`))
  problems += missing.length + diffs.length
}

// Settings documents (e.g. historicalCowNames) → farmSettings
for (const s of source.settings || []) {
  const value = s.mapping !== undefined ? s.mapping : s.value
  if (flag !== '--verify') {
    const { error } = await sb.from('farmSettings').upsert({ key: s.__docId, value, updatedAt: new Date().toISOString() }, { onConflict: 'key' })
    if (error) { console.error(`✗ farmSettings ${s.__docId}: ${error.message}`); problems++ }
    else console.log(`✓ farmSettings: ${s.__docId}`)
  }
}

console.log(problems ? `\n${problems} problem(s) found.` : '\nAll records are in Supabase and match Firebase exactly.')
process.exit(problems ? 1 : 0)
