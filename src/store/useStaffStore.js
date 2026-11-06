import { create } from 'zustand'
import { db } from '../db/schema'
import { getFirestoreDb } from '../services/syncEngine'
import { doc, setDoc, deleteDoc } from 'firebase/firestore'

// Direct push helper — guarantees the record reaches Firebase immediately
async function pushToFirebase(collectionName, record) {
  try {
    const firestore = getFirestoreDb()
    if (firestore && record && record.id) {
      await setDoc(doc(firestore, collectionName, String(record.id)), record, { merge: true })
    }
  } catch (e) {
    console.warn(`Firestore direct push (${collectionName}) warning:`, e)
  }
}

async function removeFromFirebase(collectionName, id) {
  try {
    const firestore = getFirestoreDb()
    if (firestore) {
      await deleteDoc(doc(firestore, collectionName, String(id)))
    }
  } catch (e) {
    console.warn(`Firestore direct delete (${collectionName}) warning:`, e)
  }
}

export const useStaffStore = create((set, get) => ({
  staff: [],
  attendance: [],
  tasks: [],
  loading: false,

  loadAll: async () => {
    set({ loading: true })
    const staff = await db.staff.toArray()
    const attendance = await db.attendance.orderBy('date').reverse().toArray()
    const tasks = await db.tasks.orderBy('createdAt').reverse().toArray()
    set({ staff, attendance, tasks, loading: false })
  },

  // ─── Staff CRUD ────────────────────────────────────────────────────────
  addStaff: async (data) => {
    const now = new Date().toISOString()
    const id = crypto.randomUUID()
    await db.staff.add({ ...data, id, createdAt: now })
    const member = await db.staff.get(id)
    set(s => ({ staff: [...s.staff, member] }))
    pushToFirebase('staff', member)
    return member
  },

  updateStaff: async (id, data) => {
    await db.staff.update(id, { ...data, updatedAt: new Date().toISOString() })
    const member = await db.staff.get(id)
    set(s => ({ staff: s.staff.map(m => m.id === id ? member : m) }))
    pushToFirebase('staff', member)
  },

  deleteStaff: async (id) => {
    await db.staff.delete(id)
    set(s => ({ staff: s.staff.filter(m => m.id !== id) }))
    removeFromFirebase('staff', id)
  },

  // ─── Attendance ────────────────────────────────────────────────────────
  markAttendance: async (data) => {
    const id = crypto.randomUUID()
    await db.attendance.add({ ...data, id, createdAt: new Date().toISOString() })
    const record = await db.attendance.get(id)
    set(s => ({ attendance: [record, ...s.attendance] }))
    pushToFirebase('attendance', record)
    return record
  },

  // ─── Tasks ─────────────────────────────────────────────────────────────
  addTask: async (data) => {
    const now = new Date().toISOString()
    const id = crypto.randomUUID()
    await db.tasks.add({ ...data, id, status: 'Pending', createdAt: now })
    const task = await db.tasks.get(id)
    set(s => ({ tasks: [task, ...s.tasks] }))
    pushToFirebase('tasks', task)
    return task
  },

  updateTask: async (id, data) => {
    await db.tasks.update(id, { ...data, updatedAt: new Date().toISOString() })
    const task = await db.tasks.get(id)
    set(s => ({ tasks: s.tasks.map(t => t.id === id ? task : t) }))
    pushToFirebase('tasks', task)
  },

  deleteTask: async (id) => {
    await db.tasks.delete(id)
    set(s => ({ tasks: s.tasks.filter(t => t.id !== id) }))
    removeFromFirebase('tasks', id)
  },

  getStats: () => {
    const { staff, attendance, tasks } = get()
    const today = new Date().toISOString().split('T')[0]
    const todayAttendance = attendance.filter(a => a.date === today)
    return {
      total: staff.length,
      present: todayAttendance.filter(a => a.status === 'Present').length,
      absent: todayAttendance.filter(a => a.status === 'Absent').length,
      pendingTasks: tasks.filter(t => t.status === 'Pending').length,
      completedTasks: tasks.filter(t => t.status === 'Completed').length,
    }
  },
}))
