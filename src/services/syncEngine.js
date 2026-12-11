/**
 * syncEngine.js — farm data sync (animals, health, breeding, milk, feed, staff, notifications)
 *
 * All farm records now live in Supabase. Firebase is no longer used.
 * (Sacco & finance tables are synced separately by supabaseSyncEngine.js.)
 *
 * How it works — same flow as before, new backend:
 *   1. Every local write (Dexie) is caught by a hook and put on the offline queue (db.syncQueue).
 *   2. The queue is pushed to Supabase straight away when online, or when the connection returns.
 *   3. On start-up / reconnect all rows are pulled from Supabase into the local database.
 *   4. Supabase realtime pushes other devices' changes in instantly.
 *
 * The old function names (initFirebase, fetchAllFromFirebase, getFirestoreDb) are kept
 * so nothing else in the app has to change. getFirestoreDb() now returns null, which turns
 * the stores' old direct Firestore calls into no-ops; their writes reach Supabase through the queue.
 */

import { db } from '../db/schema'
import { useSyncStore } from '../store/useSyncStore'
import { supabase } from './supabaseClient'
import { FARM_TABLE_NAMES, toFarmRow, fromFarmRow } from './farmTables'

// Prevents hooks from re-queuing data that came FROM Supabase
let skipHooks = {}

// Prevents hooks from being registered more than once
let hooksInitialized = false

let ready = false
let realtimeChannel = null
let lastFullPull = 0
const missingTables = new Set()

/** Kept for compatibility with App.jsx — the farm backend is now Supabase. */
export function initFirebase() {
  ready = true
  return true
}

/** Firebase is retired: returning null makes the stores' legacy Firestore calls do nothing. */
export function getFirestoreDb() { return null }

// ─── Store reloads when remote data changes ──────────────────────────────────
const RELOADERS = {
  milkRecords:      [() => import('../store/useMilkStore').then(m => m.useMilkStore), 'loadRecords'],
  animals:          [() => import('../store/useAnimalStore').then(m => m.useAnimalStore), 'loadAnimals'],
  healthRecords:    [() => import('../store/useHealthStore').then(m => m.useHealthStore), 'loadRecords'],
  breedingRecords:  [() => import('../store/useBreedingStore').then(m => m.useBreedingStore), 'loadRecords'],
  feedInventory:    [() => import('../store/useFeedStore').then(m => m.useFeedStore), 'loadAll'],
  feedTransactions: [() => import('../store/useFeedStore').then(m => m.useFeedStore), 'loadAll'],
  staff:            [() => import('../store/useStaffStore').then(m => m.useStaffStore), 'loadAll'],
  attendance:       [() => import('../store/useStaffStore').then(m => m.useStaffStore), 'loadAll'],
  tasks:            [() => import('../store/useStaffStore').then(m => m.useStaffStore), 'loadAll'],
  notifications:    [() => import('../store/useNotificationStore').then(m => m.useNotificationStore), 'loadNotifications'],
}
const reloadTimers = {}
function scheduleReload(table) {
  const entry = RELOADERS[table]
  if (!entry) return
  const [load, fn] = entry
  const key = fn + table.slice(0, 4)
  clearTimeout(reloadTimers[key])
  reloadTimers[key] = setTimeout(async () => {
    try {
      const store = (await load())?.getState?.()
      if (store && typeof store[fn] === 'function') await store[fn]()
    } catch (_) {}
  }, 400)
}

async function readAllRows(table) {
  const rows = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select('*').order('id').range(from, from + 999)
    if (error) throw error
    rows.push(...data)
    if (data.length < 1000) return rows
  }
}

// ─── Pull ALL farm data from Supabase into local IndexedDB ───────────────────
// Records are only added/updated locally, never wiped, so a device can never lose
// data because the cloud table was empty or unreachable.
export async function fetchAllFromFirebase() {
  if (!ready || !navigator.onLine) return
  lastFullPull = Date.now()
  for (const table of FARM_TABLE_NAMES) {
    try {
      const rows = await readAllRows(table)
      missingTables.delete(table)
      if (rows.length === 0) continue
      skipHooks[table] = true
      try {
        await db[table].bulkPut(rows.map(r => fromFarmRow(table, r)))
      } finally {
        skipHooks[table] = false
      }
      scheduleReload(table)
    } catch (e) {
      if (!missingTables.has(table)) console.warn(`Supabase pull skipped for ${table}:`, e.message || e)
      missingTables.add(table)
    }
  }
  startRealtime()
  useSyncStore.getState().setLastSynced(new Date().toISOString())
}
export const fetchAllFarmData = fetchAllFromFirebase

// ─── Realtime: apply other devices' changes instantly ────────────────────────
function startRealtime() {
  if (realtimeChannel) return
  realtimeChannel = supabase.channel('farm-realtime')
  for (const table of FARM_TABLE_NAMES) {
    realtimeChannel.on('postgres_changes', { event: '*', schema: 'public', table }, async (payload) => {
      skipHooks[table] = true
      try {
        if (payload.eventType === 'DELETE') {
          if (payload.old?.id) await db[table].delete(payload.old.id)
        } else if (payload.new?.id) {
          await db[table].put(fromFarmRow(table, payload.new))
        }
        scheduleReload(table)
      } catch (e) {
        console.warn(`Realtime error on ${table}:`, e)
      } finally {
        skipHooks[table] = false
      }
    })
  }
  realtimeChannel.subscribe()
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
    if (navigator.onLine && ready) processSyncQueue()
  } catch (e) {
    console.warn('addToSyncQueue error:', e)
  }
}

// ─── Push all pending local changes up to Supabase ───────────────
// Failed items stay in the queue (status 'error') and are retried on the next run,
// so nothing is lost while offline or before the Supabase tables exist.
export async function processSyncQueue() {
  if (!ready) return
  const store = useSyncStore.getState()
  if (!store.isOnline || store.isSyncing) return

  const pending = await db.syncQueue.where('status').anyOf('pending', 'error').toArray()
  if (pending.length === 0) return

  store.setSyncing(true)
  store.setSyncError(null)

  try {
    // Only the latest change per record matters (queue ids grow over time)
    pending.sort((a, b) => a.id - b.id)
    const latest = new Map()
    for (const item of pending) latest.set(`${item.table}::${item.recordId}`, item)
    const superseded = pending.filter(i => latest.get(`${i.table}::${i.recordId}`) !== i)

    const groups = {}
    for (const item of latest.values()) {
      const key = `${item.table}::${item.operation}`
      ;(groups[key] = groups[key] || []).push(item)
    }

    const markDone = async (items) => {
      if (!items.length) return
      await db.syncQueue.bulkDelete(items.map(i => i.id))
      useSyncStore.getState().setQueueCount(await db.syncQueue.where('status').anyOf('pending', 'error').count())
    }
    const markError = async (items, message) => {
      for (const i of items) await db.syncQueue.update(i.id, { status: 'error', error: message })
      store.setSyncError(message)
    }

    for (const [key, items] of Object.entries(groups)) {
      const [table, operation] = key.split('::')
      if (!FARM_TABLE_NAMES.includes(table)) {
        // Old Firebase-era entries for Sacco/finance tables: those sync through supabaseSyncEngine
        await markDone(items)
        continue
      }
      for (let i = 0; i < items.length; i += 500) {
        const chunk = items.slice(i, i + 500)
        try {
          if (operation === 'delete') {
            const { error } = await supabase.from(table).delete().in('id', chunk.map(c => String(c.recordId)))
            if (error) throw error
            await markDone(chunk)
          } else {
            const rows = []
            const bad = []
            for (const c of chunk) {
              try {
                const row = toFarmRow(table, { ...JSON.parse(c.data), id: c.recordId })
                if (row) rows.push(row); else bad.push(c)
              } catch (_) { bad.push(c) }
            }
            if (bad.length) await markError(bad, 'Bad data')
            if (rows.length) {
              const { error } = await supabase.from(table).upsert(rows, { onConflict: 'id' })
              if (error) throw error
            }
            await markDone(chunk.filter(c => !bad.includes(c)))
          }
        } catch (e) {
          console.warn(`Supabase ${operation} on ${table} failed — will retry:`, e.message || e)
          await markError(chunk, e.message || String(e))
        }
      }
    }

    await markDone(superseded)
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

  FARM_TABLE_NAMES.forEach(table => {
    db[table].hook('creating', function (primKey, obj) {
      this.onsuccess = function (generatedKey) {
        if (skipHooks[table]) return
        setTimeout(() => addToSyncQueue(table, 'upsert', generatedKey, { ...obj, id: generatedKey }), 0)
      }
    })

    // Capture mods + obj BEFORE onsuccess fires
    db[table].hook('updating', function (mods, primKey, obj) {
      if (skipHooks[table]) return
      const fullRecord = { ...obj, ...mods }
      this.onsuccess = function () {
        setTimeout(() => addToSyncQueue(table, 'upsert', primKey, fullRecord), 0)
      }
    })

    db[table].hook('deleting', function (primKey, obj, trans) {
      if (skipHooks[table]) return
      if (trans && typeof trans.on === 'function') {
        trans.on('complete', () => setTimeout(() => addToSyncQueue(table, 'delete', primKey, null), 0))
      } else {
        setTimeout(() => addToSyncQueue(table, 'delete', primKey, null), 0)
      }
    })
  })
}

// ─── Upload every local farm record to Supabase (manual recovery tool) ───────
export async function forceUploadAllLocalData() {
  console.log('⬆️ Uploading all local farm data to Supabase...')
  for (const table of FARM_TABLE_NAMES) {
    const rows = (await db[table].toArray()).map(r => toFarmRow(table, r)).filter(Boolean)
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await supabase.from(table).upsert(rows.slice(i, i + 500), { onConflict: 'id' })
      if (error) { console.error(`❌ ${table}:`, error.message); break }
    }
    if (rows.length) console.log(`✅ ${table}: ${rows.length} records`)
  }
}

export async function forceUploadSaccoData() {
  const { forceUploadSaccoToSupabase } = await import('./supabaseSyncEngine')
  return forceUploadSaccoToSupabase()
}

/** No longer needed — Supabase tables are created by supabase/farm_tables_schema.sql */
export async function initializeEmptyCollections() {}

// ─── Bootstrap: call this once from App.jsx ───────────────────────
export function initSyncEngine() {
  const store = useSyncStore.getState()
  ready = true

  setupDexieHooks()

  window.forceUploadFarmToSupabase = forceUploadAllLocalData

  const sync = () => processSyncQueue().then(() => fetchAllFromFirebase())

  const handleOnline = () => { store.setOnline(true); sync() }
  const handleOffline = () => store.setOnline(false)
  // A full pull on focus only if the last one is older than 10 minutes — realtime covers the rest
  const handleFocus = () => {
    if (!navigator.onLine) return
    processSyncQueue()
    if (Date.now() - lastFullPull > 10 * 60 * 1000) fetchAllFromFirebase()
  }

  window.addEventListener('online', handleOnline)
  window.addEventListener('offline', handleOffline)
  window.addEventListener('focus', handleFocus)
  store.setOnline(navigator.onLine)

  db.syncQueue.where('status').anyOf('pending', 'error').count().then(n => store.setQueueCount(n))

  // Push anything left over from previous sessions (including changes Firebase never accepted)
  if (navigator.onLine) processSyncQueue()

  const interval = setInterval(() => { if (navigator.onLine) processSyncQueue() }, 2 * 60 * 1000)

  return () => {
    window.removeEventListener('online', handleOnline)
    window.removeEventListener('offline', handleOffline)
    window.removeEventListener('focus', handleFocus)
    clearInterval(interval)
  }
}
