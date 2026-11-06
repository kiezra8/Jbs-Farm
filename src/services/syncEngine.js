import { db } from '../db/schema'
import { useSyncStore } from '../store/useSyncStore'
import { initializeApp } from 'firebase/app'
import { getFirestore, collection, getDocs, doc, setDoc, deleteDoc, writeBatch } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: "AIzaSyBtBDImA3JxW6drta2qG8Kacx4lk7yG85M",
  authDomain: "erands-guy.firebaseapp.com",
  projectId: "erands-guy",
  storageBucket: "erands-guy.firebasestorage.app",
  messagingSenderId: "184159634431",
  appId: "1:184159634431:web:a5a2f328444104562a1dca",
  measurementId: "G-29GWN7E6C6"
};

let firestore = null

// Prevents hooks from re-queuing data that came FROM Firebase
let skipHooks = {}

// Prevents hooks from being registered more than once
let hooksInitialized = false

export function initFirebase() {
  try {
    const app = initializeApp(firebaseConfig)
    firestore = getFirestore(app)
    return true
  } catch (e) {
    console.warn('Firebase init failed:', e)
  }
  return false
}

export function getFirestoreDb() { return firestore }

// All tables that get synced via Firebase — Dexie name : Firebase collection name
// NOTE: Sacco & Finance tables are intentionally excluded — they sync via Supabase instead
const SYNC_TABLES = {
  animals:          'animals',
  healthRecords:    'healthRecords',
  breedingRecords:  'breedingRecords',
  milkRecords:      'milkRecords',
  feedInventory:    'feedInventory',
  feedTransactions: 'feedTransactions',
  staff:            'staff',
  attendance:       'attendance',
  tasks:            'tasks',
  notifications:    'notifications',
  // saccoMembers, saccoShares, saccoInvestors, saccoTransactions,
  // saccoSavings, saccoYearlySavings, finances ← handled by supabaseSyncEngine.js
}

import { onSnapshot } from 'firebase/firestore'

// Store active listeners so we can unsubscribe if needed
let unsubscribes = []

// ─── Pull ALL data from Firebase into local IndexedDB (REAL-TIME) ─────────────
// This replaces the old polling method with instant real-time sync
export async function fetchAllFromFirebase() {
  if (!firestore) return
  console.log('⬇️  Setting up real-time sync from Firebase...')

  // Clear old listeners if we are reconnecting
  unsubscribes.forEach(unsub => unsub())
  unsubscribes = []

  // Lazy-load stores to avoid circular imports
  const getMilkStore   = () => import('../store/useMilkStore').then(m => m.useMilkStore.getState())
  const getAnimalStore = () => import('../store/useAnimalStore').then(m => m.useAnimalStore?.getState?.())
  const getFinanceStore= () => import('../store/useFinanceStore').then(m => m.useFinanceStore?.getState?.())
  const getStaffStore  = () => import('../store/useStaffStore').then(m => m.useStaffStore?.getState?.())
  const getFeedStore   = () => import('../store/useFeedStore').then(m => m.useFeedStore?.getState?.())
  const getNotifStore  = () => import('../store/useNotificationStore').then(m => m.useNotificationStore?.getState?.())

  // Map each Dexie table to the store reload function that should run when it changes
  // Note: Sacco tables removed — they are now handled by supabaseSyncEngine
  const MILK_TABLES  = new Set(['milkRecords'])
  const ANIMAL_TABLES= new Set(['animals','healthRecords','breedingRecords'])
  const FINANCE_TABLES=new Set(['finances'])
  const STAFF_TABLES = new Set(['staff','attendance','tasks'])
  const FEED_TABLES  = new Set(['feedInventory','feedTransactions'])
  const NOTIF_TABLES = new Set(['notifications'])

  // Debounce: avoid reloading the same store many times in one snapshot batch
  let saccoReloadTimer = null
  let milkReloadTimer  = null
  let animalReloadTimer= null
  let financeReloadTimer=null
  let staffReloadTimer = null

  const scheduleReload = (timerRef, delayMs, loaderFn, reloadFnName) => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(async () => {
      try {
        const store = await loaderFn()
        if (store && typeof store[reloadFnName] === 'function') {
          await store[reloadFnName]()
        }
      } catch (_) {}
      timerRef.current = null
    }, delayMs)
  }

  // Use object wrappers so timers can be mutated inside the closure
  const milkT   = { current: null }
  const animalT = { current: null }
  const financeT= { current: null }
  const staffT  = { current: null }
  const feedT   = { current: null }
  const notifT  = { current: null }

  try {
    for (const [dexieTable, firebaseCollection] of Object.entries(SYNC_TABLES)) {
      try {
        const q = collection(firestore, firebaseCollection)
        
        // onSnapshot listens for real-time changes. Whenever ANY user adds/edits data,
        // this triggers instantly and updates the local IndexedDB.
        const unsub = onSnapshot(q, async (querySnapshot) => {
          skipHooks[dexieTable] = true // Prevent echoing changes back to Firebase
          try {
            const toUpsert = []
            const toDelete = []

            querySnapshot.docChanges().forEach((change) => {
              const docData = change.doc.data()
              if (docData.id === '_placeholder') return

              if (change.type === 'added' || change.type === 'modified') {
                toUpsert.push(docData)
              } else if (change.type === 'removed') {
                toDelete.push(docData.id) // Get the ID to delete locally
              }
            })

            // Apply Firebase changes to local IndexedDB
            if (toUpsert.length > 0) {
              await db[dexieTable].bulkPut(toUpsert)
            }
            if (toDelete.length > 0) {
              await db[dexieTable].bulkDelete(toDelete)
            }

            // ── Notify the correct UI store to reload so screen updates instantly ──
            const hasChanges = toUpsert.length > 0 || toDelete.length > 0
            if (hasChanges) {
              if (MILK_TABLES.has(dexieTable)) {
                scheduleReload(milkT, 400, getMilkStore, 'loadRecords')
              } else if (ANIMAL_TABLES.has(dexieTable)) {
                scheduleReload(animalT, 400, getAnimalStore, 'loadAnimals')
              } else if (FINANCE_TABLES.has(dexieTable)) {
                scheduleReload(financeT, 400, getFinanceStore, 'loadTransactions')
              } else if (STAFF_TABLES.has(dexieTable)) {
                scheduleReload(staffT, 400, getStaffStore, 'loadAll')
              } else if (FEED_TABLES.has(dexieTable)) {
                scheduleReload(feedT, 400, getFeedStore, 'loadAll')
              } else if (NOTIF_TABLES.has(dexieTable)) {
                scheduleReload(notifT, 400, getNotifStore, 'loadNotifications')
              }
            }
          } catch (err) {
            console.error(`Error updating local ${dexieTable}:`, err)
          } finally {
            skipHooks[dexieTable] = false
          }
        }, (error) => {
          console.warn(`Real-time sync error on ${dexieTable}:`, error.message)
        })

        unsubscribes.push(unsub)
      } catch (e) {
        console.warn(`Could not setup real-time sync for ${dexieTable}:`, e.message)
      }
    }

    useSyncStore.getState().setLastSynced(new Date().toISOString())
    console.log('✅ Real-time Firebase sync initialized')
  } catch (e) {
    console.error('Fatal sync setup error:', e)
  }
}


// ─── Add a single record change to the local pending queue ────────
export async function addToSyncQueue(table, operation, recordId, data) {
  try {
    await db.syncQueue.add({
      table,
      operation,
      recordId,
      data: JSON.stringify(data),
      status: 'pending',
      createdAt: new Date().toISOString(),
    })
    useSyncStore.getState().incrementQueue()

    // Immediately attempt to flush the queue if we are online
    if (navigator.onLine && firestore) {
      processSyncQueue()
    }
  } catch (e) {
    console.warn('addToSyncQueue error:', e)
  }
}

// ─── Push all pending local changes up to Firebase (batched) ──────────────
export async function processSyncQueue() {
  if (!firestore) return
  const store = useSyncStore.getState()
  if (!store.isOnline || store.isSyncing) return

  const pending = await db.syncQueue
    .where('status').anyOf('pending', 'error')
    .toArray()

  if (pending.length === 0) return

  store.setSyncing(true)
  store.setSyncError(null)

  const BATCH_LIMIT = 500 // Firestore max ops per batch

  try {
    // Split into upserts and deletes
    const upserts = pending.filter(i => i.operation === 'upsert')
    const deletes = pending.filter(i => i.operation === 'delete')

    // ── Process upserts in batches of BATCH_LIMIT ──────────────────
    for (let i = 0; i < upserts.length; i += BATCH_LIMIT) {
      const chunk = upserts.slice(i, i + BATCH_LIMIT)
      const batch = writeBatch(firestore)
      const batchItems = []

      for (const item of chunk) {
        try {
          const data = JSON.parse(item.data)
          if (!data) continue
          batch.set(doc(firestore, item.table, String(item.recordId)), data, { merge: true })
          batchItems.push(item)
        } catch (parseErr) {
          // Bad JSON — mark as error so we don't retry forever
          await db.syncQueue.update(item.id, { status: 'error', error: 'Bad data' })
        }
      }

      if (batchItems.length > 0) {
        try {
          await batch.commit()
          for (const item of batchItems) {
            await db.syncQueue.update(item.id, { status: 'synced' })
            store.decrementQueue()
          }
        } catch (e) {
          console.error('Batch upsert failed:', e.message)
          for (const item of batchItems) {
            await db.syncQueue.update(item.id, { status: 'error', error: e.message })
          }
          store.setSyncError(e.message)
        }
      }
    }

    // ── Process deletes in batches of BATCH_LIMIT ──────────────────
    for (let i = 0; i < deletes.length; i += BATCH_LIMIT) {
      const chunk = deletes.slice(i, i + BATCH_LIMIT)
      const batch = writeBatch(firestore)

      for (const item of chunk) {
        batch.delete(doc(firestore, item.table, String(item.recordId)))
      }

      try {
        await batch.commit()
        for (const item of chunk) {
          await db.syncQueue.update(item.id, { status: 'synced' })
          store.decrementQueue()
        }
      } catch (e) {
        console.error('Batch delete failed:', e.message)
        for (const item of chunk) {
          await db.syncQueue.update(item.id, { status: 'error', error: e.message })
        }
        store.setSyncError(e.message)
      }
    }

    store.setLastSynced(new Date().toISOString())
  } catch (e) {
    store.setSyncError(e.message)
  } finally {
    store.setSyncing(false)
  }
}

// ─── Dexie table hooks — intercept every local write ──────────────
export function setupDexieHooks() {
  if (hooksInitialized) return
  hooksInitialized = true

  Object.keys(SYNC_TABLES).forEach(table => {
    // CREATE — a new record was inserted locally
    db[table].hook('creating', function (primKey, obj, trans) {
      this.onsuccess = function (generatedKey) {
        if (skipHooks[table]) return
        setTimeout(() => {
          addToSyncQueue(table, 'upsert', generatedKey, { ...obj, id: generatedKey })
        }, 0)
      }
    })

    // UPDATE — an existing record was modified locally
    // IMPORTANT: onsuccess receives nothing useful; capture mods+obj BEFORE it fires
    db[table].hook('updating', function (mods, primKey, obj) {
      const fullRecord = { ...obj, ...mods }   // reconstruct the updated record
      this.onsuccess = function () {
        if (skipHooks[table]) return
        setTimeout(() => {
          addToSyncQueue(table, 'upsert', primKey, fullRecord)
        }, 0)
      }
    })

    // DELETE — a record was removed locally
    db[table].hook('deleting', function (primKey, obj, trans) {
      if (skipHooks[table]) return
      if (trans && typeof trans.on === 'function') {
        trans.on('complete', () => {
          setTimeout(() => {
            addToSyncQueue(table, 'delete', primKey, null)
          }, 0)
        })
      } else {
        setTimeout(() => {
          addToSyncQueue(table, 'delete', primKey, null)
        }, 0)
      }
    })
  })
}

// ─── Migration Helper: Upload all existing local data to Firebase ─
export async function forceUploadAllLocalData() {
  if (!firestore) return
  console.log('⬆️ Forcing upload of all existing local data to Firebase...')
  
  try {
    for (const [dexieTable, firebaseCollection] of Object.entries(SYNC_TABLES)) {
      const records = await db[dexieTable].toArray()
      if (records.length === 0) continue
      
      let count = 0
      // Process in batches of 500 (Firestore limit)
      for (let i = 0; i < records.length; i += 500) {
        const batch = writeBatch(firestore)
        const chunk = records.slice(i, i + 500)
        
        for (const record of chunk) {
          if (!record.id) continue
          const docRef = doc(firestore, firebaseCollection, String(record.id))
          batch.set(docRef, record, { merge: true })
          count++
        }
        
        await batch.commit()
      }
      console.log(`✅ Uploaded ${count} records to [${firebaseCollection}]`)
    }
    console.log('🚀 Migration to Firebase complete! Check your Firebase Console.')
  } catch (e) {
    console.error('❌ Migration failed:', e)
  }
}

// ─── Force Upload ONLY Sacco Data (now redirects to Supabase) ──────────────
export async function forceUploadSaccoData() {
  // Sacco data now lives in Supabase, not Firebase
  // Import and call the Supabase version
  const { forceUploadSaccoToSupabase } = await import('./supabaseSyncEngine')
  return forceUploadSaccoToSupabase()
}

// ─── Init Helper: Create empty placeholder docs to make collections visible ─
export async function initializeEmptyCollections() {
  if (!firestore) return
  console.log('⬆️ Generating placeholders to make all collections visible...')
  
  try {
    for (const firebaseCollection of Object.values(SYNC_TABLES)) {
      // Write a dummy document so Firebase creates the collection.
      // The app is programmed to ignore any document with id: '_placeholder'
      await setDoc(doc(firestore, firebaseCollection, '_placeholder'), {
        id: '_placeholder',
        note: 'This keeps the collection visible in Firebase even when empty. Do not delete unless you have other data here.'
      })
    }
    console.log('✅ Placeholders created! Refresh your Firebase Console to see all categories.')
  } catch (e) {
    console.error('❌ Placeholder generation failed:', e)
  }
}

// ─── Bootstrap: call this once from App.jsx ───────────────────────
export function initSyncEngine() {
  const store = useSyncStore.getState()

  setupDexieHooks()

  // Expose migration tools globally for easy manual triggering
  window.forceUploadToFirebase = forceUploadAllLocalData
  window.initializeEmptyCollections = initializeEmptyCollections

  const handleOnline = () => {
    store.setOnline(true)
    // When connection is restored: push local changes, then pull latest from cloud
    processSyncQueue().then(() => fetchAllFromFirebase())
  }
  const handleOffline = () => store.setOnline(false)
  const handleFocus = () => {
    if (navigator.onLine && firestore) {
      processSyncQueue().then(() => fetchAllFromFirebase())
    }
  }

  window.addEventListener('online', handleOnline)
  window.addEventListener('offline', handleOffline)
  window.addEventListener('focus', handleFocus)
  store.setOnline(navigator.onLine)

  // Count any existing pending items from previous sessions
  db.syncQueue
    .where('status').anyOf('pending', 'error')
    .count()
    .then(n => store.setQueueCount(n))

  // Auto-sync every 2 minutes when online
  const interval = setInterval(() => {
    if (navigator.onLine && firestore) {
      processSyncQueue().then(() => fetchAllFromFirebase())
    }
  }, 2 * 60 * 1000)

  return () => {
    window.removeEventListener('online', handleOnline)
    window.removeEventListener('offline', handleOffline)
    window.removeEventListener('focus', handleFocus)
    clearInterval(interval)
  }
}
