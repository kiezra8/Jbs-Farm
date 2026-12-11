// Read-only export of every Firestore collection the app syncs.
// Usage: node scratch/export_firebase.mjs <output.json>
import { initializeApp } from 'firebase/app'
import { getFirestore, collection, getDocs } from 'firebase/firestore'
import fs from 'fs'

const app = initializeApp({
  apiKey: "AIzaSyBtBDImA3JxW6drta2qG8Kacx4lk7yG85M",
  authDomain: "erands-guy.firebaseapp.com",
  projectId: "erands-guy",
})
const fsdb = getFirestore(app)
const COLS = ['animals','healthRecords','breedingRecords','milkRecords','feedInventory','feedTransactions','staff','attendance','tasks','notifications','finances','saccoMembers']
const out = {}
for (const c of COLS) {
  try {
    const snap = await getDocs(collection(fsdb, c))
    out[c] = snap.docs.map(d => ({ __docId: d.id, ...d.data() })).filter(r => r.id !== '_placeholder')
    const fields = {}
    for (const r of out[c]) for (const [k, v] of Object.entries(r)) {
      const t = v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v
      fields[k] = fields[k] || new Set(); fields[k].add(t)
    }
    console.log(`${c}: ${out[c].length}`)
    console.log('   ' + Object.entries(fields).map(([k, s]) => `${k}:${[...s].join('|')}`).join(', '))
  } catch (e) { console.log(`${c}: ERROR ${e.message}`) }
}
fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1))
process.exit(0)
