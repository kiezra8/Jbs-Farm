/**
 * farmTables.js
 *
 * Single source of truth for the farm tables that now live in Supabase
 * (they used to live in Firebase). Used by the app's sync engine AND by
 * scratch/migrate_firebase_to_supabase.mjs, so both convert records the same way.
 *
 * Column types:
 *   text  — string
 *   num   — finite number
 *   bool  — true / false
 *   date  — 'YYYY-MM-DD'
 *   ts    — ISO timestamp
 *   json  — anything (used where old data mixes types, e.g. animal status: 'Healthy' or ['Healthy','Pregnant'])
 *
 * A value that does not fit its column type, and any field not listed here,
 * is stored in the row's "extra" JSONB column. Nothing is ever dropped and a
 * write can never fail because of an unexpected field or a badly typed value.
 * Must stay in step with supabase/farm_tables_schema.sql.
 */

export const FARM_TABLES = {
  animals: {
    tagNumber: 'text', name: 'text', breed: 'text', gender: 'text', status: 'json',
    dob: 'date', age: 'json', weight: 'num', color: 'text', purchaseDate: 'date',
    purchasePrice: 'num', hasCalf: 'bool', notes: 'text', createdAt: 'ts', updatedAt: 'ts',
  },
  healthRecords: {
    animalId: 'text', type: 'text', date: 'date', diagnosis: 'text', treatment: 'text',
    vaccine: 'text', vet: 'text', cost: 'num', nextDue: 'date', notes: 'text',
    createdAt: 'ts', updatedAt: 'ts',
  },
  breedingRecords: {
    animalId: 'text', type: 'text', date: 'date', bull: 'text', status: 'text',
    expectedCalving: 'date', notes: 'text', createdAt: 'ts', updatedAt: 'ts',
  },
  milkRecords: {
    animalId: 'text', tagNumber: 'text', animalName: 'text', date: 'date', session: 'text',
    amount: 'num', calvesAmount: 'num', createdAt: 'ts', updatedAt: 'ts',
  },
  feedInventory: {
    feedType: 'text', unit: 'text', currentStock: 'num', minStock: 'num', unitCost: 'num',
    createdAt: 'ts', updatedAt: 'ts',
  },
  feedTransactions: {
    feedType: 'text', type: 'text', date: 'date', quantity: 'num', unitCost: 'num',
    totalCost: 'num', supplier: 'text', notes: 'text', createdAt: 'ts', updatedAt: 'ts',
  },
  staff: {
    name: 'text', role: 'text', phone: 'text', salary: 'num', joinDate: 'date',
    status: 'text', createdAt: 'ts', updatedAt: 'ts',
  },
  attendance: {
    staffId: 'text', date: 'date', status: 'text', notes: 'text', createdAt: 'ts', updatedAt: 'ts',
  },
  tasks: {
    staffId: 'text', title: 'text', description: 'text', status: 'text', priority: 'text',
    dueDate: 'date', createdAt: 'ts', updatedAt: 'ts',
  },
  notifications: {
    type: 'text', title: 'text', message: 'text', read: 'bool', createdAt: 'ts',
  },
}

export const FARM_TABLE_NAMES = Object.keys(FARM_TABLES)

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function fits(type, v) {
  switch (type) {
    case 'text': return typeof v === 'string'
    case 'num':  return typeof v === 'number' && Number.isFinite(v)
    case 'bool': return typeof v === 'boolean'
    case 'date': return typeof v === 'string' && DATE_RE.test(v) && !Number.isNaN(Date.parse(v))
    case 'ts':   return typeof v === 'string' && v.length >= 10 && !Number.isNaN(Date.parse(v))
    case 'json': return true
    default:     return false
  }
}

/** App/Firebase record → Supabase row */
export function toFarmRow(table, record) {
  const cols = FARM_TABLES[table]
  if (!cols || !record || record.id === undefined || record.id === null) return null
  const row = { id: String(record.id) }
  for (const k of Object.keys(cols)) row[k] = null   // full row: a field removed in the app is cleared in Supabase too
  const extra = {}
  for (const [k, v] of Object.entries(record)) {
    if (k === 'id' || k === '__docId' || v === undefined) continue
    const type = cols[k]
    if (type && v !== null && fits(type, v)) row[k] = v
    else extra[k] = v
  }
  row.extra = extra
  return row
}

/** Supabase row → App record (same shape the app always used) */
export function fromFarmRow(table, row) {
  const cols = FARM_TABLES[table]
  if (!cols || !row) return row
  const rec = { id: row.id }
  for (const k of Object.keys(cols)) {
    const v = row[k]
    if (v === null || v === undefined) continue
    rec[k] = cols[k] === 'ts' ? new Date(v).toISOString() : (cols[k] === 'num' ? Number(v) : v)
  }
  if (row.extra && typeof row.extra === 'object') Object.assign(rec, row.extra)
  return rec
}
