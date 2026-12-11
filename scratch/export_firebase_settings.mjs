// Read-only export of the Firestore "settings" collection into the backup file.
// Usage: node scratch/export_firebase_settings.mjs <backup.json>
import { initializeApp } from 'firebase/app'
import { getFirestore, collection, getDocs } from 'firebase/firestore'
import fs from 'fs'
const app = initializeApp({ apiKey: "AIzaSyBtBDImA3JxW6drta2qG8Kacx4lk7yG85M", authDomain: "erands-guy.firebaseapp.com", projectId: "erands-guy" })
const snap = await getDocs(collection(getFirestore(app), 'settings'))
const backup = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
backup.settings = snap.docs.map(d => ({ __docId: d.id, ...d.data() }))
fs.writeFileSync(process.argv[2], JSON.stringify(backup, null, 1))
for (const s of backup.settings) console.log(s.__docId, Object.keys(s), s.mapping ? Object.keys(s.mapping).length + ' mapped cows' : '')
process.exit(0)
