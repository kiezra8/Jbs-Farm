/**
 * supabaseSyncEngine.js
 *
 * Handles all Sacco data sync via Supabase (PostgreSQL).
 * Firebase is NOT used for Sacco tables anymore.
 *
 * Tables handled:
 *   saccoMembers, saccoShares, saccoInvestors,
 *   saccoTransactions, saccoSavings, saccoYearlySavings,
 *   finances (also synced here for cross-device expense visibility)
 */

import { db } from '../db/schema'
import { supabase } from './supabaseClient'

const SACCO_TABLES = [
  'saccoMembers',
  'saccoShares',
  'saccoInvestors',
  'saccoTransactions',
  'saccoSavings',
  'saccoYearlySavings',
  'finances',
]

// Supabase table names (same as Dexie table names)
const TABLE_MAP = {
  saccoMembers:       'saccoMembers',
  saccoShares:        'saccoShares',
  saccoInvestors:     'saccoInvestors',
  saccoTransactions:  'saccoTransactions',
  saccoSavings:       'saccoSavings',
  saccoYearlySavings: 'saccoYearlySavings',
  finances:           'finances',
}

export const ALLOWED_COLS = {
  saccoMembers: [
    'id', 'name', 'phone', 'nin', 'category', 'photo',
    'correctBalance', 'jan', 'feb', 'mar', 'apr', 'may', 'jun',
    'jul', 'aug', 'sep', 'oct', 'nov', 'dec', 'total',
    'shares', 'admin', 'savings', 'mandatory', 'withdrawable',
    'requested', 'difference', 'noOfShares', 'sheetSource', 'createdAt'
  ],
  saccoShares: ['id', 'memberId', 'shareCount', 'createdAt'],
  saccoInvestors: [
    'id', 'memberId', 'name', 'category', 'investorType',
    'investmentPhase', 'marketingStrategy', 'programAmount',
    'investmentAmount', 'balance', 'moneyMakerAmount', 'cowsPerYear',
    'status', 'createdAt'
  ],
  saccoTransactions: [
    'id', 'date', 'type', 'source', 'category', 'amount',
    'paymentMethod', 'isBanked', 'description', 'createdAt'
  ],
  saccoSavings: ['id', 'memberId', 'savingAmount', 'updatedAt'],
  saccoYearlySavings: [
    'id', 'memberId', 'year', 'jan', 'feb', 'mar', 'apr', 'may',
    'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec', 'total', 'createdAt'
  ],
  finances: [
    'id', 'date', 'type', 'source', 'category', 'amount',
    'description', 'reference', 'createdAt', 'updatedAt'
  ]
}

export function sanitizeForSupabase(table, record) {
  if (!record) return record
  const allowed = ALLOWED_COLS[table]
  if (!allowed) return { ...record }
  const clean = {}
  for (const k of allowed) {
    if (record[k] !== undefined) clean[k] = record[k]
  }
  if (table === 'saccoMembers' && typeof clean.category === 'string') {
    clean.category = [clean.category]
  }
  if (table === 'saccoTransactions' && record.memberId && (!clean.description || !clean.description.includes('[mid:'))) {
    clean.description = (`[mid:${record.memberId}] ` + (clean.description || '')).trim()
  }
  // The day mobile money or cash reached the bank travels in the description, like the member id
  if (table === 'saccoTransactions' && record.bankedOn && !(clean.description || '').includes('[bk:')) {
    const d = clean.description || ''
    const mid = d.match(/^\[mid:[^\]]+\]\s*/)?.[0] || ''
    clean.description = `${mid}[bk:${record.bankedOn}] ${d.slice(mid.length)}`.trim()
  }
  return clean
}

export function restoreFromSupabase(table, record) {
  if (!record) return record
  const clean = { ...record }
  if (table === 'saccoMembers') {
    clean.category = cleanCategory(clean.category)
  }
  if (table === 'saccoTransactions' && clean.description && clean.description.includes('[mid:')) {
    const match = clean.description.match(/^\[mid:([^\]]+)\]\s*(.*)$/)
    if (match) {
      clean.memberId = match[1]
      clean.description = match[2]
    }
  }
  if (table === 'saccoTransactions') {
    const bk = (clean.description || '').match(/^\[bk:([^\]]+)\]\s*(.*)$/)
    clean.bankedOn = bk ? bk[1] : null
    if (bk) clean.description = bk[2]
  }
  return clean
}

// Pioneer rows only tell a member their pioneer target. The money itself is already counted in
// their shares, so the admin screens must not load them as a second investment.
const isPortalOnly = (table, record) => table === 'saccoInvestors' && record?.investmentPhase === 'Pioneer'

let realtimeChannels = []
let skipHooks = {}
let isSyncingAll = false

// The SACCO records were replaced on 21 Dec 2026. Each device drops its old local copy once,
// so records from before the change can never be shown or sent back to the cloud.
const SACCO_DATA_VERSION = '2026-12-21'
const VERSION_KEY = 'saccoDataVersion'

function cleanCategory(cat) {
  if (!cat) return ['Saving Member']
  let list = []
  if (Array.isArray(cat)) {
    for (const item of cat) {
      if (typeof item === 'string' && (item.startsWith('[') || item.includes('"'))) {
        try {
          const parsed = JSON.parse(item)
          if (Array.isArray(parsed)) list.push(...parsed)
          else list.push(parsed)
        } catch (_) { list.push(item) }
      } else if (typeof item === 'string' && item.includes(',')) {
        list.push(...item.split(',').map(s => s.trim()))
      } else { list.push(item) }
    }
  } else if (typeof cat === 'string') {
    try {
      if (cat.trim().startsWith('[')) {
        const parsed = JSON.parse(cat)
        if (Array.isArray(parsed)) list.push(...parsed)
        else list.push(parsed)
      } else {
        list.push(...cat.split(',').map(s => s.trim()))
      }
    } catch (_) { list.push(cat) }
  }
  const cleaned = Array.from(new Set(list.map(s => String(s).trim()).filter(Boolean)))
  return cleaned.length > 0 ? cleaned : ['Saving Member']
}

// ─── Pull ALL Sacco Data from Supabase into local IndexedDB ─────────────────
export async function fetchAllSaccoFromSupabase() {
  if (isSyncingAll) return
  isSyncingAll = true
  console.log('⬇ Fetching Sacco data from Supabase...')

  // Prevent local auto-creation or writes from triggering writes back to Supabase
  SACCO_TABLES.forEach(t => { skipHooks[t] = true })
  const replaceLocal = localStorage.getItem(VERSION_KEY) !== SACCO_DATA_VERSION
  let allLoaded = true

  try {
    for (const dexieTable of SACCO_TABLES) {
      const sbTable = TABLE_MAP[dexieTable]
      try {
        let allData = []
        let from = 0
        let failed = false
        const PAGE_SIZE = 1000

        while (true) {
          const { data, error } = await supabase
            .from(sbTable)
            .select('*')
            .order('id')
            .range(from, from + PAGE_SIZE - 1)

          if (error) {
            console.warn(`⚠️ Could not fetch ${sbTable} (page starting ${from}):`, error.message)
            failed = true
            break
          }

          if (!data || data.length === 0) break
          allData = allData.concat(data)

          if (data.length < PAGE_SIZE) break
          from += PAGE_SIZE
        }

        if (failed) allLoaded = false
        else if (replaceLocal && dexieTable !== 'finances') await db[dexieTable].clear()

        if (allData.length > 0) {
          const cleanData = allData.filter(r => !isPortalOnly(dexieTable, r)).map(record => restoreFromSupabase(dexieTable, record))
          if (dexieTable === 'saccoInvestors') await db.saccoInvestors.filter(r => isPortalOnly(dexieTable, r)).delete()
          await db[dexieTable].bulkPut(cleanData)
          console.log(`✅ Loaded ${cleanData.length} records into local [${dexieTable}]`)
        }
      } catch (e) {
        allLoaded = false
        console.error(`Error loading ${dexieTable}:`, e)
      }
    }
    if (replaceLocal && allLoaded) localStorage.setItem(VERSION_KEY, SACCO_DATA_VERSION)

    // Refresh UI state across stores
    try {
      const { useSaccoStore } = await import('../store/useSaccoStore')
      const state = useSaccoStore.getState()
      if (typeof state.loadSaccoData === 'function') {
        await state.loadSaccoData()
      }
    } catch (_) {}

    try {
      const { useFinanceStore } = await import('../store/useFinanceStore')
      const fState = useFinanceStore.getState()
      if (typeof fState.loadTransactions === 'function') {
        await fState.loadTransactions()
      }
    } catch (_) {}

  } finally {
    SACCO_TABLES.forEach(t => { skipHooks[t] = false })
    isSyncingAll = false
  }

  console.log('✅ Sacco data loaded from Supabase.')
}

// ─── Push ALL local Sacco data to Supabase ──────────────────────────────────
export async function forceUploadSaccoToSupabase() {
  console.log('⬆️ Pushing all local Sacco data to Supabase...')

  let grandTotal = 0
  for (const dexieTable of SACCO_TABLES) {
    const sbTable = TABLE_MAP[dexieTable]
    try {
      const records = await db[dexieTable].toArray()
      if (records.length === 0) continue

      for (let i = 0; i < records.length; i += 300) {
        const chunk = records.slice(i, i + 300)
        const cleanChunk = chunk.map(record => sanitizeForSupabase(dexieTable, record))

        const { error } = await supabase
          .from(sbTable)
          .upsert(cleanChunk, { onConflict: 'id' })

        if (error) {
          console.error(`❌ Upsert failed for ${sbTable} chunk ${i}:`, error.message)
          throw new Error(`Table "${sbTable}" failed: ${error.message}`)
        } else {
          grandTotal += cleanChunk.length
        }
      }
      console.log(`✅ Pushed ${records.length} records to Supabase [${sbTable}]`)
    } catch (e) {
      console.error(`Error pushing ${dexieTable}:`, e)
      throw e
    }
  }

  console.log(`🚀 Sacco push complete! Total records sent: ${grandTotal}`)
  return grandTotal
}

// ─── Upsert a single Sacco record to Supabase ───────────────────────────────
export async function upsertSaccoRecord(dexieTable, record) {
  if (!record || !record.id || skipHooks[dexieTable]) return
  const sbTable = TABLE_MAP[dexieTable]
  if (!sbTable) return

  try {
    const cleanRecord = sanitizeForSupabase(dexieTable, record)
    const { error } = await supabase
      .from(sbTable)
      .upsert(cleanRecord, { onConflict: 'id' })
    if (error) {
      console.warn(`⚠️ Supabase upsert failed for ${sbTable}:`, error.message)
    } else {
      console.log(`✅ Pushed 1 record to Supabase [${sbTable}]`)
    }
  } catch (e) {
    console.warn(`upsertSaccoRecord error (${sbTable}):`, e)
  }
}

// ─── Delete a single Sacco record from Supabase ─────────────────────────────
export async function deleteSaccoRecord(dexieTable, id) {
  if (skipHooks[dexieTable] || isSyncingAll) return
  const sbTable = TABLE_MAP[dexieTable]
  if (!sbTable) return

  try {
    const { error } = await supabase.from(sbTable).delete().eq('id', id)
    if (error) {
      console.warn(`⚠️ Supabase delete failed for ${sbTable}:`, error.message)
    }
  } catch (e) {
    console.warn(`deleteSaccoRecord error (${sbTable}):`, e)
  }
}

// ─── Clear an entire Sacco table in Supabase ─────────────────────────────
export async function clearSaccoTable(dexieTable) {
  const sbTable = TABLE_MAP[dexieTable]
  if (!sbTable) return

  try {
    const { error } = await supabase.from(sbTable).delete().neq('id', '00000000-0000-0000-0000-000000000000')
    if (error) {
      await supabase.from(sbTable).delete().not('id', 'is', null)
    }
    console.log(`✅ Cleared all rows from Supabase table [${sbTable}]`)
  } catch (e) {
    console.warn(`clearSaccoTable error (${sbTable}):`, e)
  }
}

// ─── Setup Supabase Realtime listeners for all Sacco tables ─────────────────
export function initSupabaseSaccoSync() {
  realtimeChannels.forEach(ch => supabase.removeChannel(ch))
  realtimeChannels = []

  for (const dexieTable of SACCO_TABLES) {
    const sbTable = TABLE_MAP[dexieTable]

    const channel = supabase
      .channel(`realtime-${sbTable}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: sbTable },
        async (payload) => {
          if (isPortalOnly(dexieTable, payload.new)) return
          skipHooks[dexieTable] = true
          try {
            if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
              const record = restoreFromSupabase(dexieTable, payload.new)
              await db[dexieTable].put(record)
            } else if (payload.eventType === 'DELETE') {
              await db[dexieTable].delete(payload.old.id)
            }

            if (dexieTable === 'finances') {
              try {
                const { useFinanceStore } = await import('../store/useFinanceStore')
                const fState = useFinanceStore.getState()
                if (typeof fState.loadTransactions === 'function') await fState.loadTransactions()
              } catch (_) {}
            } else {
              const { useSaccoStore } = await import('../store/useSaccoStore')
              const state = useSaccoStore.getState()
              if (typeof state.loadSaccoData === 'function') {
                await state.loadSaccoData()
              }
            }
          } catch (e) {
            console.warn(`Realtime error on ${sbTable}:`, e)
          } finally {
            skipHooks[dexieTable] = false
          }
        }
      )
      .subscribe()

    realtimeChannels.push(channel)
  }

  console.log('✅ Supabase realtime sync initialized for Sacco tables.')
}

// ─── Setup Dexie hooks for Sacco tables to auto-push to Supabase ────────────
let saccoHooksInitialized = false
export function setupSaccoDexieHooks() {
  if (saccoHooksInitialized) return
  saccoHooksInitialized = true

  for (const dexieTable of SACCO_TABLES) {
    db[dexieTable].hook('creating', function (primKey, obj) {
      if (skipHooks[dexieTable] || isSyncingAll) return
      this.onsuccess = function (generatedKey) {
        upsertSaccoRecord(dexieTable, { ...obj, id: generatedKey })
      }
    })

    db[dexieTable].hook('updating', function (mods, primKey, obj) {
      if (skipHooks[dexieTable] || isSyncingAll) return
      const fullRecord = { ...obj, ...mods }
      this.onsuccess = function () {
        upsertSaccoRecord(dexieTable, fullRecord)
      }
    })

    db[dexieTable].hook('deleting', function (primKey) {
      if (skipHooks[dexieTable] || isSyncingAll) return
      this.onsuccess = function () {
        deleteSaccoRecord(dexieTable, primKey)
      }
    })
  }

  console.log('✅ Sacco Dexie hooks wired to Supabase.')
}

// ─── Main init: call this from App.jsx alongside initSyncEngine() ────────────
export function initSaccoSync() {
  setupSaccoDexieHooks()
  initSupabaseSaccoSync()

  if (navigator.onLine) {
    fetchAllSaccoFromSupabase()
  }

  window.addEventListener('online', () => {
    fetchAllSaccoFromSupabase()
  })

  window.addEventListener('focus', () => {
    if (navigator.onLine) fetchAllSaccoFromSupabase()
  })

  window.pushSaccoToCloud = forceUploadSaccoToSupabase
}
