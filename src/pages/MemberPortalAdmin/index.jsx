import { useEffect, useMemo, useRef, useState } from 'react'
import {
  UserCheck, UserX, KeyRound, Ban, RotateCcw, Trash2, MessageCircle, Globe, History, Search,
  Copy, Send, Loader2, Eye, Plus, RefreshCw, AlertTriangle, Phone, Megaphone, Clock, Square, Users,
} from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import Modal from '../../components/ui/Modal'
import { useSaccoStore, findMatchingMember, cleanName } from '../../store/useSaccoStore'
import { db } from '../../db/schema'
import { upsertSaccoRecord } from '../../services/supabaseSyncEngine'
import {
  listApplications, updateApplication, listAccounts, createAccount, updateAccount, deleteAccountForMember,
  logAction, listActions, listMessages, sendMessage, markChatRead, subscribeChat,
  generateAccessCode,
} from '../../site/memberApi'
import { listSiteMedia, addSiteMedia, updateSiteMedia, deleteSiteMedia, listLeaders, saveLeader, MAX_VIDEO_MB as MEDIA_MAX_VIDEO_MB } from '../../site/contentApi'
import { listAllNews, createNews, updateNews, deleteNews, newsStatus, MAX_IMAGES, MAX_VIDEO_MB } from '../../site/newsApi'

const fmtDate = (iso) => iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'
const waLink = (phone, text) => {
  let p = String(phone || '').replace(/\D/g, '')
  if (p.startsWith('0')) p = '256' + p.slice(1)
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`
}
const codeMessage = (name, code) =>
  `Hello ${name}, welcome to JB's Team 100 Modern Farmers SACCO. Your member code is ${code}. Open the SACCO app, tap "Log in", choose "Already a member" and enter this code to see your savings, shares and statement.`

// ─── Reason dialog: every action needs a written reason ──────────────────────
function ReasonDialog({ open, title, description, confirmLabel, danger, confirmText, onClose, onConfirm, children, canConfirm = true }) {
  const [reason, setReason] = useState('')
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { if (open) { setReason(''); setTyped(''); setError(''); setBusy(false) } }, [open])

  const ok = reason.trim().length >= 5 && (!confirmText || typed.trim().toUpperCase() === confirmText.toUpperCase()) && canConfirm
  const submit = async () => {
    if (!ok) return
    setBusy(true); setError('')
    try { await onConfirm(reason.trim()); onClose() } catch (e) { setError(e.message || String(e)) } finally { setBusy(false) }
  }

  return (
    <Modal isOpen={open} onClose={() => !busy && onClose()} title={title} size="sm">
      <div className="space-y-4">
        {description && <p className="text-sm text-slate-300">{description}</p>}
        {children}
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1">Reason (required)</label>
          <textarea className="input-field min-h-[90px]" value={reason} onChange={e => setReason(e.target.value)} placeholder="Explain why you are taking this action…" />
          <p className="text-[11px] text-slate-500 mt-1">Saved in the action log with the date and member.</p>
        </div>
        {confirmText && (
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Type <b className="text-red-400">{confirmText}</b> to confirm</label>
            <input className="input-field" value={typed} onChange={e => setTyped(e.target.value)} />
          </div>
        )}
        {error && <div className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl p-3">{error}</div>}
        <div className="flex justify-end gap-2">
          <button className="btn-secondary" onClick={onClose} disabled={busy}>Cancel</button>
          <button className={danger ? 'btn-danger' : 'btn-primary'} onClick={submit} disabled={!ok || busy}>
            {busy && <Loader2 size={16} className="animate-spin" />} {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  )
}

// ─── Create a SACCO member record from an approved application ──────────────
// Written directly (not via addMember) so a new applicant is never merged into
// an existing member who happens to have a similar name.
async function createMemberFromApplication(app, year) {
  const now = new Date().toISOString()
  const id = crypto.randomUUID()
  const member = {
    id, name: cleanName(app.fullName), phone: app.phone || '', nin: app.nin || '', photo: app.photo || '',
    category: ['Saving Member'], sheetSource: 'Online Sign-up', noOfShares: 1, createdAt: now,
  }
  const share = { id: crypto.randomUUID(), memberId: id, shareCount: 1, createdAt: now }
  const saving = { id: crypto.randomUUID(), memberId: id, savingAmount: 0, updatedAt: now }
  const yearly = {
    id: crypto.randomUUID(), memberId: id, year: String(year),
    jan: 0, feb: 0, mar: 0, apr: 0, may: 0, jun: 0, jul: 0, aug: 0, sep: 0, oct: 0, nov: 0, dec: 0, total: 0, createdAt: now,
  }
  await db.saccoMembers.add(member)
  await db.saccoShares.add(share)
  await db.saccoSavings.add(saving)
  await db.saccoYearlySavings.add(yearly)
  await upsertSaccoRecord('saccoMembers', member)
  await Promise.all([
    upsertSaccoRecord('saccoShares', share),
    upsertSaccoRecord('saccoSavings', saving),
    upsertSaccoRecord('saccoYearlySavings', yearly),
  ])
  return member
}

function Photo({ src, size = 44, label }) {
  return src
    ? <img src={src} alt={label || ''} className="rounded-xl object-cover flex-shrink-0" style={{ width: size, height: size }} />
    : <div className="rounded-xl bg-white/10 flex items-center justify-center text-slate-400 flex-shrink-0" style={{ width: size, height: size }}>{(label || '?').charAt(0)}</div>
}

function ApplicationDetails({ app }) {
  const row = (k, v) => v ? <div className="flex justify-between gap-4 text-sm py-1"><span className="text-slate-400">{k}</span><span className="text-white text-right">{v}</span></div> : null
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="text-center"><img src={app.photo} alt="Member" className="w-full aspect-square object-cover rounded-2xl bg-white/5" /><p className="text-xs text-slate-400 mt-1">Member</p></div>
        <div className="text-center"><img src={app.nokPhoto} alt="Next of kin" className="w-full aspect-square object-cover rounded-2xl bg-white/5" /><p className="text-xs text-slate-400 mt-1">Next of kin</p></div>
      </div>
      <div className="glass-card p-4">
        <p className="text-xs uppercase tracking-wider text-green-400 mb-2">Member</p>
        {row('Full name', app.fullName)}{row('Phone', app.phone)}{row('Email', app.email)}{row('NIN', app.nin)}
        {row('Date of birth', app.dateOfBirth)}{row('Gender', app.gender)}{row('Address', app.address)}{row('Occupation', app.occupation)}
      </div>
      <div className="glass-card p-4">
        <p className="text-xs uppercase tracking-wider text-amber-400 mb-2">Next of kin</p>
        {row('Full name', app.nokName)}{row('Phone', app.nokPhone)}{row('Relationship', app.nokRelationship)}{row('NIN', app.nokNin)}
      </div>
      <div className="text-xs text-slate-500">Applied {fmtDate(app.createdAt)}{app.decidedAt ? ` · Decided ${fmtDate(app.decidedAt)}` : ''}{app.decisionReason ? ` · Reason: ${app.decisionReason}` : ''}</div>
    </div>
  )
}

// ─── Tab: Applications ───────────────────────────────────────────────────────
function ApplicationsTab({ apps, accounts, reload }) {
  const { members, selectedYear, loadSaccoData } = useSaccoStore()
  const [filter, setFilter] = useState('pending')
  const [viewing, setViewing] = useState(null)
  const [approving, setApproving] = useState(null)
  const [declining, setDeclining] = useState(null)
  const [mode, setMode] = useState('new')
  const [linkId, setLinkId] = useState('')
  const [linkSearch, setLinkSearch] = useState('')
  const [issued, setIssued] = useState(null)

  const shown = apps.filter(a => filter === 'all' || a.status === filter)
  const similar = approving ? findMatchingMember(members, approving.fullName) : null

  useEffect(() => {
    if (!approving) return
    setMode(similar ? 'link' : 'new')
    setLinkId(similar?.id || '')
    setLinkSearch('')
  }, [approving?.id])

  const linkOptions = useMemo(() => {
    const q = linkSearch.trim().toLowerCase()
    return members.filter(m => !q || (m.name || '').toLowerCase().includes(q) || (m.phone || '').includes(q)).slice(0, 50)
  }, [members, linkSearch])

  const approve = async (reason) => {
    const app = approving
    let memberId, memberName
    if (mode === 'link') {
      const m = members.find(x => x.id === linkId)
      if (!m) throw new Error('Choose the existing member to link.')
      if (accounts.some(a => a.memberId === m.id)) throw new Error(`${m.name} already has a member code.`)
      memberId = m.id; memberName = m.name
    } else {
      const m = await createMemberFromApplication(app, selectedYear || new Date().getFullYear())
      memberId = m.id; memberName = m.name
    }
    const account = await createAccount({ memberId, memberName, applicationId: app.id })
    await updateApplication(app.id, { status: 'approved', decisionReason: reason, decidedAt: new Date().toISOString(), memberId })
    await logAction({ action: mode === 'link' ? 'Approved sign-up (linked to existing member)' : 'Approved sign-up (new member)', reason, memberId, applicationId: app.id, memberName })
    await loadSaccoData()
    await reload()
    setIssued({ name: memberName, code: account.accessCode, phone: app.phone })
  }

  const decline = async (reason) => {
    const app = declining
    await updateApplication(app.id, { status: 'declined', decisionReason: reason, decidedAt: new Date().toISOString() })
    await logAction({ action: 'Declined sign-up', reason, applicationId: app.id, memberName: app.fullName })
    await reload()
  }

  const counts = { pending: 0, approved: 0, declined: 0 }
  apps.forEach(a => { counts[a.status] = (counts[a.status] || 0) + 1 })

  return (
    <div className="space-y-4">
      <div className="flex gap-2 flex-wrap">
        {['pending', 'approved', 'declined', 'all'].map(f => (
          <button key={f} onClick={() => setFilter(f)} className={filter === f ? 'btn-primary' : 'btn-secondary'}>
            {f.charAt(0).toUpperCase() + f.slice(1)}{f !== 'all' ? ` (${counts[f] || 0})` : ''}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="glass-card p-10 text-center text-slate-500">No {filter === 'all' ? '' : filter} applications.</div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {shown.map(a => (
            <div key={a.id} className="glass-card p-4">
              <div className="flex gap-3">
                <Photo src={a.photo} size={56} label={a.fullName} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-white font-semibold truncate">{a.fullName}</p>
                    <span className={a.status === 'pending' ? 'badge-amber' : a.status === 'approved' ? 'badge-green' : 'badge-red'}>{a.status}</span>
                  </div>
                  <p className="text-sm text-slate-400 flex items-center gap-1"><Phone size={12} /> {a.phone}</p>
                  <p className="text-xs text-slate-500 mt-1">Next of kin: {a.nokName} ({a.nokRelationship})</p>
                  <p className="text-xs text-slate-500">Applied {fmtDate(a.createdAt)}</p>
                  {a.decisionReason && <p className="text-xs text-slate-400 mt-1">Reason: {a.decisionReason}</p>}
                </div>
              </div>
              <div className="flex gap-2 mt-3 flex-wrap">
                <button className="btn-secondary" onClick={() => setViewing(a)}><Eye size={15} /> View</button>
                {a.status === 'pending' && <>
                  <button className="btn-primary" onClick={() => setApproving(a)}><UserCheck size={15} /> Approve</button>
                  <button className="btn-danger" onClick={() => setDeclining(a)}><UserX size={15} /> Decline</button>
                </>}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={!!viewing} onClose={() => setViewing(null)} title={viewing?.fullName || ''} size="md">
        {viewing && <ApplicationDetails app={viewing} />}
      </Modal>

      <ReasonDialog
        open={!!approving} onClose={() => setApproving(null)} onConfirm={approve}
        title={`Approve ${approving?.fullName || ''}`} confirmLabel="Approve & issue code"
        canConfirm={mode === 'new' || !!linkId}
      >
        {similar && (
          <div className="text-sm text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl p-3 flex gap-2">
            <AlertTriangle size={16} className="flex-shrink-0 mt-0.5" />
            <span>A member with a similar name already exists: <b>{similar.name}</b>{similar.phone ? ` (${similar.phone})` : ''}. If this is the same person, link to them so they see their existing savings.</span>
          </div>
        )}
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-sm text-slate-300"><input type="radio" checked={mode === 'new'} onChange={() => setMode('new')} /> Create a new SACCO member (1 share, zero savings)</label>
          <label className="flex items-center gap-2 text-sm text-slate-300"><input type="radio" checked={mode === 'link'} onChange={() => setMode('link')} /> Link to an existing SACCO member</label>
        </div>
        {mode === 'link' && (
          <div className="space-y-2">
            <input className="input-field" placeholder="Search members by name or phone" value={linkSearch} onChange={e => setLinkSearch(e.target.value)} />
            <select className="input-field" value={linkId} onChange={e => setLinkId(e.target.value)} size={6}>
              {linkOptions.map(m => <option key={m.id} value={m.id}>{m.name}{m.phone ? ` — ${m.phone}` : ''}{accounts.some(a => a.memberId === m.id) ? ' (has code)' : ''}</option>)}
            </select>
          </div>
        )}
      </ReasonDialog>

      <ReasonDialog
        open={!!declining} onClose={() => setDeclining(null)} onConfirm={decline} danger
        title={`Decline ${declining?.fullName || ''}`} confirmLabel="Decline application"
        description="The applicant will see this reason when they check their application status."
      />

      <CodeIssuedModal issued={issued} onClose={() => setIssued(null)} />
    </div>
  )
}

function CodeIssuedModal({ issued, onClose }) {
  const [copied, setCopied] = useState(false)
  return (
    <Modal isOpen={!!issued} onClose={onClose} title="Member code issued" size="sm">
      {issued && (
        <div className="space-y-4 text-center">
          <p className="text-sm text-slate-300">Give this code to <b className="text-white">{issued.name}</b>. They use it to log in to the member portal.</p>
          <div className="text-3xl font-mono tracking-widest text-green-400 py-3 rounded-2xl bg-white/5">{issued.code}</div>
          <div className="flex gap-2 justify-center flex-wrap">
            <button className="btn-secondary" onClick={() => { navigator.clipboard?.writeText(issued.code); setCopied(true) }}><Copy size={15} /> {copied ? 'Copied' : 'Copy code'}</button>
            {issued.phone && <a className="btn-primary" href={waLink(issued.phone, codeMessage(issued.name, issued.code))} target="_blank" rel="noreferrer"><Send size={15} /> Send on WhatsApp</a>}
          </div>
        </div>
      )}
    </Modal>
  )
}

// ─── Tab: Members & codes ────────────────────────────────────────────────────
function MembersTab({ accounts, apps, reload }) {
  const { members, deleteMember, loadSaccoData } = useSaccoStore()
  const [q, setQ] = useState('')
  const [onlyCodes, setOnlyCodes] = useState(false)
  const [action, setAction] = useState(null) // { type, member, account }
  const [issued, setIssued] = useState(null)
  const [viewing, setViewing] = useState(null)

  const accByMember = useMemo(() => new Map(accounts.map(a => [a.memberId, a])), [accounts])
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase()
    return members
      .filter(m => !onlyCodes || accByMember.has(m.id))
      .filter(m => !s || (m.name || '').toLowerCase().includes(s) || (m.phone || '').includes(s) || (accByMember.get(m.id)?.accessCode || '').toLowerCase().includes(s))
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
  }, [members, accByMember, q, onlyCodes])

  const run = async (reason) => {
    const { type, member, account } = action
    if (type === 'assign') {
      const acc = await createAccount({ memberId: member.id, memberName: member.name })
      await logAction({ action: 'Assigned member code', reason, memberId: member.id, memberName: member.name })
      setIssued({ name: member.name, code: acc.accessCode, phone: member.phone })
    } else if (type === 'regenerate') {
      const code = generateAccessCode()
      await updateAccount(account.id, { accessCode: code })
      await logAction({ action: 'Issued new member code (old code stopped working)', reason, memberId: member.id, memberName: member.name })
      setIssued({ name: member.name, code, phone: member.phone })
    } else if (type === 'deactivate') {
      await updateAccount(account.id, { status: 'deactivated', statusReason: reason })
      await logAction({ action: 'Deactivated member', reason, memberId: member.id, memberName: member.name })
    } else if (type === 'reactivate') {
      await updateAccount(account.id, { status: 'active', statusReason: '' })
      await logAction({ action: 'Reactivated member', reason, memberId: member.id, memberName: member.name })
    } else if (type === 'delete') {
      await logAction({ action: 'Deleted member and all their SACCO records', reason, memberId: member.id, memberName: member.name })
      if (account) await deleteAccountForMember(member.id)
      await deleteMember(member.id)
      await loadSaccoData()
    }
    await reload()
  }

  const dialogs = {
    assign:     { title: 'Assign member code', confirmLabel: 'Create code', description: 'A new login code will be created for this member.' },
    regenerate: { title: 'Issue a new code', confirmLabel: 'Issue new code', description: 'The current code will stop working immediately.' },
    deactivate: { title: 'Deactivate member', confirmLabel: 'Deactivate', danger: true, description: 'The member is signed out and cannot log in to the portal or chat until reactivated. Their SACCO records are kept. They will see this reason.' },
    reactivate: { title: 'Reactivate member', confirmLabel: 'Reactivate', description: 'The member can log in again with their existing code.' },
    delete:     { title: 'Delete member', confirmLabel: 'Delete permanently', danger: true, confirmText: 'DELETE', description: 'This permanently removes the member from the SACCO, including their shares, savings, yearly savings and investor records, on every device. This cannot be undone. Consider deactivating instead.' },
  }
  const d = action ? dialogs[action.type] : {}
  const appFor = (m) => apps.find(a => a.memberId === m.id)

  return (
    <div className="space-y-4">
      <div className="flex gap-2 flex-wrap items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input className="input-field pl-9" placeholder="Search by name, phone or code" value={q} onChange={e => setQ(e.target.value)} />
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-300"><input type="checkbox" checked={onlyCodes} onChange={e => setOnlyCodes(e.target.checked)} /> Only members with a code</label>
      </div>
      <p className="text-xs text-slate-500">{rows.length} members · {accounts.length} with portal codes · {accounts.filter(a => a.status !== 'active').length} deactivated</p>

      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-slate-400 border-b border-white/10">
              <th className="p-3">Member</th><th className="p-3">Code</th><th className="p-3">Status</th><th className="p-3 text-right">Actions</th>
            </tr></thead>
            <tbody>
              {rows.slice(0, 200).map(m => {
                const acc = accByMember.get(m.id)
                const app = appFor(m)
                return (
                  <tr key={m.id} className="border-b border-white/5">
                    <td className="p-3">
                      <div className="flex items-center gap-3">
                        <Photo src={m.photo} size={36} label={m.name} />
                        <div className="min-w-0"><p className="text-white font-medium truncate">{m.name}</p><p className="text-xs text-slate-500">{m.phone || '—'}</p></div>
                      </div>
                    </td>
                    <td className="p-3 font-mono text-green-400 whitespace-nowrap">{acc?.accessCode || <span className="text-slate-500 font-sans">—</span>}</td>
                    <td className="p-3">
                      {!acc ? <span className="badge-gray">No code</span>
                        : acc.status === 'active' ? <span className="badge-green">Active</span>
                        : <span className="badge-red" title={acc.statusReason}>Deactivated</span>}
                    </td>
                    <td className="p-3">
                      <div className="flex gap-1.5 justify-end flex-wrap">
                        {app && <button className="btn-secondary !px-2.5 !py-1.5 text-xs" onClick={() => setViewing(app)}><Eye size={14} /> Sign-up</button>}
                        {!acc && <button className="btn-primary !px-2.5 !py-1.5 text-xs" onClick={() => setAction({ type: 'assign', member: m })}><KeyRound size={14} /> Assign code</button>}
                        {acc && <>
                          <button className="btn-secondary !px-2.5 !py-1.5 text-xs" onClick={() => setIssued({ name: m.name, code: acc.accessCode, phone: m.phone })}><Send size={14} /> Share</button>
                          <button className="btn-secondary !px-2.5 !py-1.5 text-xs" onClick={() => setAction({ type: 'regenerate', member: m, account: acc })}><RefreshCw size={14} /> New code</button>
                          {acc.status === 'active'
                            ? <button className="btn-danger !px-2.5 !py-1.5 text-xs" onClick={() => setAction({ type: 'deactivate', member: m, account: acc })}><Ban size={14} /> Deactivate</button>
                            : <button className="btn-secondary !px-2.5 !py-1.5 text-xs" onClick={() => setAction({ type: 'reactivate', member: m, account: acc })}><RotateCcw size={14} /> Reactivate</button>}
                        </>}
                        <button className="btn-danger !px-2.5 !py-1.5 text-xs" onClick={() => setAction({ type: 'delete', member: m, account: acc })}><Trash2 size={14} /> Delete</button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {rows.length > 200 && <p className="p-3 text-xs text-slate-500">Showing the first 200. Search to find others.</p>}
      </div>

      <ReasonDialog open={!!action} onClose={() => setAction(null)} onConfirm={run}
        title={`${d.title || ''}: ${action?.member?.name || ''}`} confirmLabel={d.confirmLabel} danger={d.danger}
        confirmText={d.confirmText} description={d.description} />
      <CodeIssuedModal issued={issued} onClose={() => setIssued(null)} />
      <Modal isOpen={!!viewing} onClose={() => setViewing(null)} title={viewing?.fullName || ''} size="md">
        {viewing && <ApplicationDetails app={viewing} />}
      </Modal>
    </div>
  )
}

// ─── Tab: Chat ───────────────────────────────────────────────────────────────
function ChatTab({ accounts, onUnread }) {
  const [messages, setMessages] = useState([])
  const [active, setActive] = useState(null)
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [error, setError] = useState('')
  const bottomRef = useRef(null)

  const load = () => listMessages(null).then(rows => { setMessages(rows); setError('') }).catch(e => setError(e.message))
  useEffect(() => {
    load()
    const unsub = subscribeChat(null, load)
    const t = setInterval(load, 15000)
    return () => { unsub(); clearInterval(t) }
  }, [])

  const threads = useMemo(() => {
    const map = new Map()
    for (const m of messages) {
      const t = map.get(m.memberId) || { memberId: m.memberId, last: null, unread: 0 }
      t.last = m
      if (m.sender === 'member' && !m.readByAdmin) t.unread++
      map.set(m.memberId, t)
    }
    return [...map.values()].sort((a, b) => new Date(b.last.createdAt) - new Date(a.last.createdAt))
  }, [messages])

  useEffect(() => { onUnread?.(threads.reduce((s, t) => s + t.unread, 0)) }, [threads])

  const nameOf = (id) => accounts.find(a => a.memberId === id)?.memberName || 'Member'
  const thread = messages.filter(m => m.memberId === active)

  useEffect(() => {
    if (!active) return
    if (thread.some(m => m.sender === 'member' && !m.readByAdmin)) markChatRead(active, 'admin').then(load)
    bottomRef.current?.scrollIntoView({ block: 'end' })
  }, [active, thread.length])

  const send = async (e) => {
    e.preventDefault()
    if (!text.trim() || !active) return
    try { await sendMessage(active, 'admin', text); setText(''); load() } catch (x) { setError(x.message) }
  }

  const startable = accounts
    .filter(a => a.status === 'active' && !threads.some(t => t.memberId === a.memberId))
    .filter(a => q.trim() && (a.memberName || '').toLowerCase().includes(q.trim().toLowerCase()))
    .slice(0, 8)

  return (
    <div className="grid md:grid-cols-[300px_1fr] gap-4">
      <div className="glass-card p-3 space-y-2 md:max-h-[70vh] overflow-y-auto">
        <input className="input-field" placeholder="Start a chat: search member" value={q} onChange={e => setQ(e.target.value)} />
        {startable.map(a => (
          <button key={a.id} className="w-full text-left p-2 rounded-xl hover:bg-slate-500/10 text-sm flex items-center gap-2" onClick={() => { setActive(a.memberId); setQ('') }}>
            <Plus size={14} /> {a.memberName}
          </button>
        ))}
        {threads.length === 0 && !q && <p className="text-sm text-slate-500 p-2">No conversations yet.</p>}
        {threads.map(t => (
          <button key={t.memberId} onClick={() => setActive(t.memberId)}
            className={`w-full text-left p-3 rounded-xl transition-colors ${active === t.memberId ? 'bg-green-500/15' : 'hover:bg-slate-500/10'}`}>
            <div className="flex justify-between gap-2">
              <span className="text-sm font-semibold truncate">{nameOf(t.memberId)}</span>
              {t.unread > 0 && <span className="badge-green">{t.unread}</span>}
            </div>
            <p className="text-xs text-slate-500 truncate">{t.last.sender === 'admin' ? 'You: ' : ''}{t.last.body}</p>
          </button>
        ))}
      </div>

      <div className="glass-card flex flex-col min-h-[60vh] md:max-h-[70vh]">
        {!active ? (
          <div className="flex-1 flex items-center justify-center text-slate-500 text-sm p-8 text-center"><div><MessageCircle size={32} className="mx-auto mb-2 opacity-50" />Choose a conversation</div></div>
        ) : (
          <>
            <div className="p-4 border-b border-slate-500/20 font-semibold">{nameOf(active)}</div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {thread.length === 0 && <p className="text-sm text-slate-500">No messages yet.</p>}
              {thread.map(m => (
                <div key={m.id} className={`max-w-[78%] px-3 py-2 rounded-2xl text-sm whitespace-pre-wrap break-words ${m.sender === 'admin' ? 'ml-auto' : ''}`}
                  style={m.sender === 'admin' ? { background: '#15803d', color: '#ffffff' } : { background: 'rgba(100,116,139,0.14)' }}>
                  {m.body}
                  <div className="text-[10px] opacity-70 mt-1">{fmtDate(m.createdAt)}</div>
                </div>
              ))}
              <div ref={bottomRef} />
            </div>
            <form onSubmit={send} className="p-3 border-t border-slate-500/20 flex gap-2">
              <input className="input-field flex-1" value={text} onChange={e => setText(e.target.value)} placeholder="Reply…" maxLength={2000} />
              <button className="btn-primary" disabled={!text.trim()}><Send size={16} /></button>
            </form>
          </>
        )}
        {error && <p className="text-sm text-red-400 p-3">{error}</p>}
      </div>
    </div>
  )
}

// ─── Tab: Life at the SACCO (videos, photos, activities on the website) ─────
function PreviewGrid({ files }) {
  const [urls, setUrls] = useState([])
  useEffect(() => {
    const u = files.map(f => URL.createObjectURL(f))
    setUrls(u)
    return () => u.forEach(x => URL.revokeObjectURL(x))
  }, [files])
  if (!urls.length) return null
  return <div className="grid grid-cols-3 gap-2 mt-2">{urls.map(u => <img key={u} src={u} alt="" className="w-full aspect-square object-cover rounded-lg" />)}</div>
}

function WebsiteTab() {
  const blank = { type: 'image', title: '', description: '', eventDate: '', videoMode: 'link', videoUrl: '', videoFile: null, imageFiles: [] }
  const [form, setForm] = useState(blank)
  const [items, setItems] = useState([])
  const [filter, setFilter] = useState('all')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const set = (patch) => setForm(f => ({ ...f, ...patch }))

  const load = () => listSiteMedia().then(setItems).catch(e => setError(e.message))
  useEffect(() => { load() }, [])

  const save = async (e) => {
    e.preventDefault()
    setError('')
    try {
      if (!form.title.trim()) throw new Error('Add a title.')
      if (form.type === 'image' && form.imageFiles.length === 0) throw new Error('Choose at least one photo.')
      if (form.type === 'video' && form.videoMode === 'link' && !form.videoUrl.trim()) throw new Error('Paste the video link.')
      if (form.type === 'video' && form.videoMode === 'upload' && !form.videoFile) throw new Error('Choose the video from your gallery.')
      setBusy(true)
      await addSiteMedia({
        ...form,
        videoUrl: form.videoMode === 'link' ? form.videoUrl : '',
        videoFile: form.videoMode === 'upload' ? form.videoFile : null,
      }, setProgress)
      setForm({ ...blank, type: form.type })
      await load()
    } catch (x) { setError(x.message) } finally { setBusy(false); setProgress('') }
  }

  const shown = items.filter(i => filter === 'all' || i.type === filter)
  const typeLabel = { video: 'Video', image: 'Photo', activity: 'Activity' }

  return (
    <div className="grid lg:grid-cols-[400px_1fr] gap-4">
      <form onSubmit={save} className="glass-card p-4 space-y-3 h-fit">
        <p className="text-white font-semibold">Add to “Life at the SACCO”</p>
        <div className="flex gap-2">
          {[['image', 'Photos'], ['video', 'Video'], ['activity', 'Activity']].map(([k, l]) => (
            <button type="button" key={k} onClick={() => set({ type: k, imageFiles: [], videoFile: null })} className={form.type === k ? 'btn-primary flex-1' : 'btn-secondary flex-1'}>{l}</button>
          ))}
        </div>
        <input className="input-field" placeholder={form.type === 'activity' ? 'Activity name, e.g. Farmer training day' : 'Title'} value={form.title} onChange={e => set({ title: e.target.value })} maxLength={140} />
        <textarea className="input-field" placeholder="Short description (optional)" value={form.description} onChange={e => set({ description: e.target.value })} />

        {form.type === 'image' && (
          <label className="block">
            <span className="text-xs text-slate-400">Photos from your gallery (you can pick several)</span>
            <input type="file" accept="image/*" multiple className="block text-sm text-slate-300 mt-1"
              onChange={e => { const files = [...e.target.files]; e.target.value = ''; set({ imageFiles: files }) }} />
            <PreviewGrid files={form.imageFiles} />
          </label>
        )}

        {form.type === 'video' && (
          <div className="space-y-2">
            <div className="flex gap-4 text-sm text-slate-300">
              <label className="flex items-center gap-2"><input type="radio" checked={form.videoMode === 'link'} onChange={() => set({ videoMode: 'link' })} /> Link (YouTube, Facebook…)</label>
              <label className="flex items-center gap-2"><input type="radio" checked={form.videoMode === 'upload'} onChange={() => set({ videoMode: 'upload' })} /> From gallery</label>
            </div>
            {form.videoMode === 'link'
              ? <input className="input-field" placeholder="https://youtube.com/…" value={form.videoUrl} onChange={e => set({ videoUrl: e.target.value })} />
              : <><input type="file" accept="video/*" className="block text-sm text-slate-300" onChange={e => set({ videoFile: e.target.files?.[0] || null })} />
                  <p className="text-[11px] text-slate-500">Max {MEDIA_MAX_VIDEO_MB} MB. For longer videos, upload to YouTube and use a link.</p></>}
          </div>
        )}

        {form.type === 'activity' && (
          <>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Date (optional)</label>
              <input type="date" className="input-field" value={form.eventDate} onChange={e => set({ eventDate: e.target.value })} />
            </div>
            <label className="block">
              <span className="text-xs text-slate-400">Photo (optional)</span>
              <input type="file" accept="image/*" className="block text-sm text-slate-300 mt-1"
                onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; set({ imageFiles: f ? [f] : [] }) }} />
              <PreviewGrid files={form.imageFiles} />
            </label>
          </>
        )}

        {error && <p className="text-sm text-red-400">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? <><Loader2 size={16} className="animate-spin" /> {progress || 'Publishing…'}</> : <><Plus size={16} /> Publish to the website</>}</button>
      </form>

      <div className="glass-card p-4">
        <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
          <p className="text-white font-semibold">On the website</p>
          <div className="flex gap-1">
            {[['all', 'All'], ['image', 'Photos'], ['video', 'Videos'], ['activity', 'Activities']].map(([k, l]) => (
              <button key={k} onClick={() => setFilter(k)} className={filter === k ? 'btn-primary !px-2.5 !py-1 text-xs' : 'btn-secondary !px-2.5 !py-1 text-xs'}>{l}</button>
            ))}
          </div>
        </div>
        {shown.length === 0 ? <p className="text-sm text-slate-500">Nothing here yet. Until you add photos and activities, the website shows built-in ones.</p> : (
          <div className="space-y-2">
            {shown.map(i => (
              <div key={i.id} className="flex items-center gap-3 p-2 rounded-xl bg-white/5">
                {i.type !== 'video' && i.url ? <img src={i.url} alt="" className="w-14 h-14 rounded-lg object-cover flex-shrink-0" />
                  : <div className="w-14 h-14 rounded-lg bg-white/10 flex items-center justify-center text-slate-400 flex-shrink-0"><Globe size={18} /></div>}
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-white truncate">{i.title}</p>
                  <p className="text-xs text-slate-500">{typeLabel[i.type]}{i.eventDate ? ` · ${i.eventDate}` : ''} · added {fmtDate(i.createdAt)}</p>
                </div>
                <button className="btn-secondary !px-2.5 !py-1.5 text-xs" onClick={() => setEditing({ ...i })}>Edit</button>
                <button className="btn-danger !px-2.5 !py-1.5" onClick={() => setDeleting(i)} aria-label="Delete"><Trash2 size={14} /></button>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal isOpen={!!editing} onClose={() => setEditing(null)} title="Edit item" size="sm">
        {editing && (
          <div className="space-y-3">
            <input className="input-field" value={editing.title} onChange={e => setEditing({ ...editing, title: e.target.value })} />
            <textarea className="input-field" value={editing.description || ''} onChange={e => setEditing({ ...editing, description: e.target.value })} placeholder="Description" />
            {editing.type === 'activity' && <input type="date" className="input-field" value={editing.eventDate || ''} onChange={e => setEditing({ ...editing, eventDate: e.target.value })} />}
            <div className="flex justify-end gap-2">
              <button className="btn-secondary" onClick={() => setEditing(null)}>Cancel</button>
              <button className="btn-primary" disabled={!editing.title.trim()} onClick={async () => {
                try {
                  await updateSiteMedia(editing.id, { title: editing.title.trim(), description: (editing.description || '').trim(), eventDate: editing.eventDate || null })
                  setEditing(null); load()
                } catch (x) { setError(x.message); setEditing(null) }
              }}>Save</button>
            </div>
          </div>
        )}
      </Modal>

      <Modal isOpen={!!deleting} onClose={() => setDeleting(null)} title="Remove from website" size="sm">
        <p className="text-sm text-slate-300">Remove “{deleting?.title}” from the website?</p>
        <div className="flex justify-end gap-2 mt-4">
          <button className="btn-secondary" onClick={() => setDeleting(null)}>Cancel</button>
          <button className="btn-danger" onClick={async () => { const i = deleting; setDeleting(null); try { await deleteSiteMedia(i); load() } catch (x) { setError(x.message) } }}><Trash2 size={15} /> Remove</button>
        </div>
      </Modal>
    </div>
  )
}

// ─── Tab: About the SACCO (chairman, manager, secretary) ────────────────────
function LeaderEditor({ leader, onSaved }) {
  const [name, setName] = useState(leader.name || '')
  const [message, setMessage] = useState(leader.message || '')
  const [photoFile, setPhotoFile] = useState(null)
  const [preview, setPreview] = useState('')
  const [removePhoto, setRemovePhoto] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  useEffect(() => { setName(leader.name || ''); setMessage(leader.message || ''); setPhotoFile(null); setRemovePhoto(false) }, [leader.updatedAt])
  useEffect(() => {
    if (!photoFile) { setPreview(''); return }
    const u = URL.createObjectURL(photoFile); setPreview(u)
    return () => URL.revokeObjectURL(u)
  }, [photoFile])

  const shownPhoto = preview || (!removePhoto && leader.photoUrl) || ''
  const dirty = photoFile || removePhoto || name !== (leader.name || '') || message !== (leader.message || '')

  const save = async () => {
    setBusy(true); setMsg('')
    try {
      await saveLeader({ role: leader.role, name, message, photoFile, removePhoto }, leader)
      setMsg('Saved'); onSaved()
    } catch (x) { setMsg(x.message) } finally { setBusy(false) }
  }

  return (
    <div className="glass-card p-4 space-y-3">
      <p className="text-xs uppercase tracking-wider text-amber-400">{leader.label}</p>
      <label className="flex items-center gap-3 cursor-pointer">
        {shownPhoto
          ? <img src={shownPhoto} alt="" className="w-20 h-20 rounded-full object-cover flex-shrink-0" />
          : <div className="w-20 h-20 rounded-full bg-white/10 flex items-center justify-center text-slate-400 text-xs text-center flex-shrink-0">No photo</div>}
        <span className="text-sm text-slate-300">{shownPhoto ? 'Tap to change photo' : 'Tap to choose a photo from the gallery'}</span>
        <input type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { setPhotoFile(f); setRemovePhoto(false) } }} />
      </label>
      {shownPhoto && <button type="button" className="text-xs text-red-400" onClick={() => { setPhotoFile(null); setRemovePhoto(true) }}>Remove photo</button>}
      <input className="input-field" placeholder={`${leader.label}'s full name`} value={name} onChange={e => setName(e.target.value)} maxLength={80} />
      <div>
        <textarea className="input-field min-h-[100px]" placeholder={`A short message from the ${leader.label.toLowerCase()} to members and visitors`} value={message} onChange={e => setMessage(e.target.value)} maxLength={400} />
        <p className="text-[11px] text-slate-500 text-right">{message.length}/400</p>
      </div>
      <div className="flex items-center gap-3">
        <button className="btn-primary" onClick={save} disabled={busy || !dirty}>{busy && <Loader2 size={15} className="animate-spin" />} Save</button>
        {msg && <span className={`text-sm ${msg === 'Saved' ? 'text-green-400' : 'text-red-400'}`}>{msg}</span>}
      </div>
    </div>
  )
}

function LeadersTab() {
  const [leaders, setLeaders] = useState([])
  const load = () => listLeaders().then(setLeaders)
  useEffect(() => { load() }, [])
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-400">These appear in “About the SACCO” on the home page and the About page. A leader shows on the website once you add their name, photo or message.</p>
      <div className="grid gap-4 md:grid-cols-3">
        {leaders.map(l => <LeaderEditor key={l.role} leader={l} onSaved={load} />)}
      </div>
    </div>
  )
}

// ─── Tab: SACCO news (members only, with a visibility period) ───────────────
const DURATIONS = [
  { key: '1d', label: '1 day', days: 1 },
  { key: '3d', label: '3 days', days: 3 },
  { key: '1w', label: '1 week', days: 7 },
  { key: '2w', label: '2 weeks', days: 14 },
  { key: '1m', label: '1 month', days: 30 },
  { key: '3m', label: '3 months', days: 90 },
  { key: 'date', label: 'Until a date…' },
  { key: 'forever', label: 'No end date' },
]

function NewsTab() {
  const blank = { title: '', body: '', mediaType: 'images', imageFiles: [], videoMode: 'link', videoUrl: '', videoFile: null, duration: '1w', untilDate: '', startDate: '' }
  const [form, setForm] = useState(blank)
  const [previews, setPreviews] = useState([])
  const [items, setItems] = useState([])
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(null)

  const load = () => listAllNews().then(setItems).catch(e => setError(e.message))
  useEffect(() => { load() }, [])
  useEffect(() => {
    const urls = form.imageFiles.map(f => URL.createObjectURL(f))
    setPreviews(urls)
    return () => urls.forEach(u => URL.revokeObjectURL(u))
  }, [form.imageFiles])

  const set = (patch) => setForm(f => ({ ...f, ...patch }))

  const computeWindow = () => {
    const from = form.startDate ? new Date(`${form.startDate}T00:00:00`) : new Date()
    let until = null
    const d = DURATIONS.find(x => x.key === form.duration)
    if (d?.days) until = new Date(from.getTime() + d.days * 864e5)
    if (form.duration === 'date') {
      if (!form.untilDate) throw new Error('Choose the last day members can see this post.')
      until = new Date(`${form.untilDate}T23:59:59`)
      if (until <= from) throw new Error('The end date must be after the start.')
    }
    return { visibleFrom: from.toISOString(), visibleUntil: until ? until.toISOString() : null }
  }

  const publish = async (e) => {
    e.preventDefault()
    setError('')
    try {
      if (!form.title.trim()) throw new Error('Add a title.')
      if (form.mediaType === 'images' && form.imageFiles.length === 0) throw new Error('Add at least one photo, or choose "Text only".')
      if (form.mediaType === 'video' && form.videoMode === 'link' && !form.videoUrl.trim()) throw new Error('Paste the video link.')
      if (form.mediaType === 'video' && form.videoMode === 'upload' && !form.videoFile) throw new Error('Choose the video file.')
      const win = computeWindow()
      setBusy(true)
      await createNews({
        title: form.title, body: form.body, mediaType: form.mediaType,
        imageFiles: form.imageFiles,
        videoUrl: form.videoMode === 'link' ? form.videoUrl : '',
        videoFile: form.videoMode === 'upload' ? form.videoFile : null,
        ...win,
      }, setProgress)
      setForm(blank)
      await load()
    } catch (x) { setError(x.message) } finally { setBusy(false); setProgress('') }
  }

  const fmt = (iso) => iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'No end date'
  const act = async (fn) => { setError(''); try { await fn(); await load() } catch (x) { setError(x.message) } }

  return (
    <div className="grid lg:grid-cols-[420px_1fr] gap-4">
      <form onSubmit={publish} className="glass-card p-4 space-y-3 h-fit">
        <p className="text-white font-semibold flex items-center gap-2"><Megaphone size={16} /> New update for members</p>
        <input className="input-field" placeholder="Title" value={form.title} onChange={e => set({ title: e.target.value })} maxLength={140} />
        <textarea className="input-field min-h-[90px]" placeholder="Message (optional)" value={form.body} onChange={e => set({ body: e.target.value })} />

        <div className="flex gap-2">
          {[['images', 'Photos'], ['video', 'Video'], ['text', 'Text only']].map(([k, l]) => (
            <button type="button" key={k} onClick={() => set({ mediaType: k })} className={form.mediaType === k ? 'btn-primary flex-1' : 'btn-secondary flex-1'}>{l}</button>
          ))}
        </div>

        {form.mediaType === 'images' && (
          <div>
            <input type="file" accept="image/*" multiple className="block text-sm text-slate-300"
              onChange={e => { const files = [...e.target.files].slice(0, MAX_IMAGES); e.target.value = ''; set({ imageFiles: files }) }} />
            <p className="text-[11px] text-slate-500 mt-1">Up to {MAX_IMAGES} photos. They are resized automatically.</p>
            {previews.length > 0 && <div className="grid grid-cols-3 gap-2 mt-2">{previews.map(u => <img key={u} src={u} alt="" className="w-full aspect-square object-cover rounded-lg" />)}</div>}
          </div>
        )}

        {form.mediaType === 'video' && (
          <div className="space-y-2">
            <div className="flex gap-4 text-sm text-slate-300">
              <label className="flex items-center gap-2"><input type="radio" checked={form.videoMode === 'link'} onChange={() => set({ videoMode: 'link' })} /> Link (YouTube, Facebook…)</label>
              <label className="flex items-center gap-2"><input type="radio" checked={form.videoMode === 'upload'} onChange={() => set({ videoMode: 'upload' })} /> Upload file</label>
            </div>
            {form.videoMode === 'link'
              ? <input className="input-field" placeholder="https://youtube.com/…" value={form.videoUrl} onChange={e => set({ videoUrl: e.target.value })} />
              : <><input type="file" accept="video/*" className="block text-sm text-slate-300" onChange={e => set({ videoFile: e.target.files?.[0] || null })} />
                  <p className="text-[11px] text-slate-500">Max {MAX_VIDEO_MB} MB. For longer videos, upload to YouTube and use a link.</p></>}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Members can see it for</label>
            <select className="input-field" value={form.duration} onChange={e => set({ duration: e.target.value })}>
              {DURATIONS.map(d => <option key={d.key} value={d.key}>{d.label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Start showing</label>
            <input type="date" className="input-field" value={form.startDate} onChange={e => set({ startDate: e.target.value })} title="Leave empty to show it now" />
          </div>
        </div>
        {form.duration === 'date' && (
          <div>
            <label className="block text-xs text-slate-400 mb-1">Last day members can see it</label>
            <input type="date" className="input-field" value={form.untilDate} onChange={e => set({ untilDate: e.target.value })} />
          </div>
        )}
        <p className="text-[11px] text-slate-500">Only logged-in, active members see updates. Leave "Start showing" empty to publish now.</p>

        {error && <p className="text-sm text-red-400">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? <><Loader2 size={16} className="animate-spin" /> {progress || 'Publishing…'}</> : <><Send size={16} /> Publish update</>}</button>
      </form>

      <div className="glass-card p-4">
        <p className="text-white font-semibold mb-3">Posted updates</p>
        {items.length === 0 ? <p className="text-sm text-slate-500">No updates yet.</p> : (
          <div className="space-y-2">
            {items.map(n => {
              const st = newsStatus(n)
              return (
                <div key={n.id} className="p-3 rounded-xl bg-white/5 flex gap-3">
                  {n.images?.[0]?.url ? <img src={n.images[0].url} alt="" className="w-14 h-14 rounded-lg object-cover flex-shrink-0" />
                    : <div className="w-14 h-14 rounded-lg bg-white/10 flex items-center justify-center text-slate-400 flex-shrink-0"><Megaphone size={18} /></div>}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm text-white font-medium truncate">{n.title}</p>
                      <span className={st === 'live' ? 'badge-green' : st === 'scheduled' ? 'badge-blue' : 'badge-gray'}>{st === 'live' ? 'Live' : st === 'scheduled' ? 'Scheduled' : 'Ended'}</span>
                      <span className="text-[11px] text-slate-500">{n.mediaType === 'images' ? `${n.images?.length || 0} photo(s)` : n.mediaType}</span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1 flex items-center gap-1"><Clock size={12} /> {fmt(n.visibleFrom)} → {fmt(n.visibleUntil)}</p>
                    <div className="flex gap-1.5 mt-2 flex-wrap">
                      {st !== 'expired' && <button className="btn-secondary !px-2.5 !py-1 text-xs" onClick={() => act(() => updateNews(n.id, { visibleUntil: new Date().toISOString() }))}><Square size={12} /> End now</button>}
                      <button className="btn-secondary !px-2.5 !py-1 text-xs" onClick={() => act(() => {
                        const base = n.visibleUntil && new Date(n.visibleUntil) > new Date() ? new Date(n.visibleUntil) : new Date()
                        return updateNews(n.id, { visibleUntil: new Date(base.getTime() + 7 * 864e5).toISOString() })
                      })}><Plus size={12} /> 7 days</button>
                      {n.visibleUntil && <button className="btn-secondary !px-2.5 !py-1 text-xs" onClick={() => act(() => updateNews(n.id, { visibleUntil: null }))}>No end date</button>}
                      <button className="btn-danger !px-2.5 !py-1 text-xs" onClick={() => setDeleting(n)}><Trash2 size={12} /> Delete</button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <Modal isOpen={!!deleting} onClose={() => setDeleting(null)} title="Delete update" size="sm">
        <p className="text-sm text-slate-300">Delete “{deleting?.title}” and its photos or video? Members will no longer see it.</p>
        <div className="flex justify-end gap-2 mt-4">
          <button className="btn-secondary" onClick={() => setDeleting(null)}>Cancel</button>
          <button className="btn-danger" onClick={() => { const n = deleting; setDeleting(null); act(() => deleteNews(n)) }}><Trash2 size={15} /> Delete</button>
        </div>
      </Modal>
    </div>
  )
}

function LogTab({ actions }) {
  return (
    <div className="glass-card overflow-hidden">
      {actions.length === 0 ? <p className="p-8 text-center text-slate-500">No actions recorded yet.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-slate-400 border-b border-white/10"><th className="p-3">When</th><th className="p-3">Member</th><th className="p-3">Action</th><th className="p-3">Reason</th></tr></thead>
            <tbody>
              {actions.map(a => (
                <tr key={a.id} className="border-b border-white/5 align-top">
                  <td className="p-3 text-slate-400 whitespace-nowrap">{fmtDate(a.createdAt)}</td>
                  <td className="p-3 text-white">{a.memberName || '—'}</td>
                  <td className="p-3 text-slate-300">{a.action}</td>
                  <td className="p-3 text-slate-300">{a.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ─── Page ────────────────────────────────────────────────────────────────────
export default function MemberPortalAdmin() {
  const { members, loadSaccoData } = useSaccoStore()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') || 'applications'
  const setTab = (key) => setParams(key === 'applications' ? {} : { tab: key }, { replace: true })
  const [apps, setApps] = useState([])
  const [accounts, setAccounts] = useState([])
  const [actions, setActions] = useState([])
  const [unreadChats, setUnreadChats] = useState(0)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const reload = async () => {
    try {
      const [a, b, c, msgs] = await Promise.all([listApplications(), listAccounts(), listActions(), listMessages(null)])
      setApps(a); setAccounts(b); setActions(c); setError('')
      setUnreadChats(msgs.filter(m => m.sender === 'member' && !m.readByAdmin).length)
    } catch (e) { setError(e.message) } finally { setLoading(false) }
  }

  useEffect(() => {
    if (members.length === 0) loadSaccoData()
    reload()
    const unsub = subscribeChat(null, () => listMessages(null)
      .then(msgs => setUnreadChats(msgs.filter(m => m.sender === 'member' && !m.readByAdmin).length))
      .catch(() => {}))
    return () => unsub()
  }, [])

  const pending = apps.filter(a => a.status === 'pending').length
  const tabs = [
    { key: 'applications', label: 'Sign-ups', icon: UserCheck, count: pending },
    { key: 'members', label: 'Members & codes', icon: KeyRound },
    { key: 'chat', label: 'Chat', icon: MessageCircle, count: unreadChats },
    { key: 'news', label: 'News', icon: Megaphone },
    { key: 'website', label: 'Life at the SACCO', icon: Globe },
    { key: 'about', label: 'About the SACCO', icon: Users },
    { key: 'log', label: 'Action log', icon: History },
  ]

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">Member Management</h1>
          <p className="text-slate-400 text-sm mt-1">Approve sign-ups, manage member codes, chat with members, post news and update the website.</p>
        </div>
        <div className="flex gap-2">
          <a href="/" target="_blank" rel="noreferrer" className="btn-secondary"><Globe size={16} /> View website</a>
          <button className="btn-secondary" onClick={reload}><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Refresh</button>
        </div>
      </div>

      {error && <div className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl p-4">{error}</div>}

      <div className="flex gap-2 flex-wrap">
        {tabs.map(({ key, label, icon: Icon, count }) => (
          <button key={key} onClick={() => setTab(key)} className={tab === key ? 'btn-primary' : 'btn-secondary'}>
            <Icon size={16} /> {label}{count > 0 && <span className="ml-1 px-1.5 rounded-full bg-amber-500 text-black text-xs">{count}</span>}
          </button>
        ))}
      </div>

      {tab === 'applications' && <ApplicationsTab apps={apps} accounts={accounts} reload={reload} />}
      {tab === 'members' && <MembersTab accounts={accounts} apps={apps} reload={reload} />}
      {tab === 'chat' && <ChatTab accounts={accounts} onUnread={setUnreadChats} />}
      {tab === 'news' && <NewsTab />}
      {tab === 'website' && <WebsiteTab />}
      {tab === 'about' && <LeadersTab />}
      {tab === 'log' && <LogTab actions={actions} />}
    </div>
  )
}
