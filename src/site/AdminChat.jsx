import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Search, Plus, Mic } from 'lucide-react'
import { listMessages, sendMessage, markChatRead, subscribeChat, listAccounts, listOrders, sendVoice, getVoice } from './memberApi'
import ChatRows, { ChatInput } from './ChatRows'
import { needsAdmin } from './MoneyOrders'

const timeOf = (iso) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

// Chat for the signed-in admin: every member's conversation, newest first.
export default function AdminChat() {
  const [messages, setMessages] = useState([])
  const [orders, setOrders] = useState([])
  const [accounts, setAccounts] = useState([])
  const [active, setActive] = useState(null)
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState([])
  const bottomRef = useRef(null)

  const load = async () => {
    try {
      const [m, o] = await Promise.all([listMessages(null), listOrders()])
      setMessages(m); setOrders(o); setError('')
    } catch (e) { setError(e.message) } finally { setLoading(false) }
  }

  useEffect(() => {
    load()
    listAccounts().then(setAccounts).catch(() => {})
    const unsub = subscribeChat(load)
    const t = setInterval(load, 10000)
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
    const open = new Set(orders.filter(needsAdmin).map(o => o.memberId))
    return [...map.values()].sort((a, b) => open.has(b.memberId) - open.has(a.memberId) || new Date(b.last.createdAt) - new Date(a.last.createdAt))
  }, [messages, orders])

  const nameOf = (id) => accounts.find(a => a.memberId === id)?.memberName || 'Member'
  const thread = messages.filter(m => m.memberId === active)
  const waiting = (id) => orders.filter(o => o.memberId === id && needsAdmin(o)).length
  const payDetails = [...new Set(orders.map(o => o.payTo).filter(Boolean))].slice(0, 10)

  useEffect(() => {
    if (!active) return
    if (thread.some(m => m.sender === 'member' && !m.readByAdmin)) markChatRead(active).then(load)
    bottomRef.current?.scrollIntoView({ block: 'end' })
  }, [active, thread.length, pending.length])

  // Shows at once with a clock, then gets its ticks (WhatsApp style)
  const optimistic = async (msg, run, undo) => {
    const tmp = { id: 'tmp-' + Date.now(), memberId: active, sender: 'admin', createdAt: new Date().toISOString(), pending: true, ...msg }
    setPending(p => [...p, tmp]); setError('')
    try { await run(); await load() } catch (x) { setError(x.message); undo?.() } finally { setPending(p => p.filter(m => m.id !== tmp.id)) }
  }
  const send = () => {
    const body = text.trim(), to = active
    if (!body || !to) return
    setText('')
    optimistic({ body }, () => sendMessage(to, body), () => setText(body))
  }
  const sendVoiceNote = (blob, secs) => { const to = active; optimistic({ body: 'Voice note', voicePending: true, voiceSeconds: Math.round(secs) }, () => sendVoice(to, blob, secs)) }

  const startable = q.trim()
    ? accounts
        .filter(a => a.status === 'active' && !threads.some(t => t.memberId === a.memberId))
        .filter(a => (a.memberName || '').toLowerCase().includes(q.trim().toLowerCase()))
        .slice(0, 8)
    : []

  if (active) {
    return (
      <div className="s-wrap s-chat">
        <div className="s-chat-head">
          <button className="s-chat-back" onClick={() => setActive(null)} aria-label="Back to conversations"><ArrowLeft size={20} /></button>
          <span className="s-chat-avatar s-chat-initial">{nameOf(active).trim().charAt(0).toUpperCase()}</span>
          <div style={{ minWidth: 0 }}><div className="s-chat-title">{nameOf(active)}</div><div className="s-chat-sub">Member</div></div>
        </div>
        <div className="s-chat-scroll">
          {thread.length === 0 && !pending.length && <div className="s-chat-day" style={{ marginTop: 24 }}>No messages yet.</div>}
          <ChatRows messages={[...thread, ...pending.filter(m => m.memberId === active)]} orders={orders} side="admin" onDone={load} payDetails={payDetails} loadVoice={getVoice} />
          <div ref={bottomRef} />
        </div>
        {error && <div className="s-alert s-alert-error" style={{ marginBottom: 8 }}>{error}</div>}
        <ChatInput value={text} onChange={setText} onSend={send} onVoice={sendVoiceNote} placeholder="Reply" autoFocus />
      </div>
    )
  }

  return (
    <div className="s-wrap" style={{ paddingTop: 14, paddingBottom: 24 }}>
      <div className="s-h2" style={{ fontSize: 20 }}>Chats</div>
      <div style={{ position: 'relative', marginTop: 12 }}>
        <Search size={16} className="s-muted" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
        <input className="s-input" style={{ paddingLeft: 36 }} value={q} onChange={e => setQ(e.target.value)} placeholder="Search a member to start a chat" />
      </div>
      {startable.length > 0 && (
        <div className="s-card" style={{ marginTop: 8, padding: 6 }}>
          {startable.map(a => (
            <button key={a.id} onClick={() => { setActive(a.memberId); setQ('') }}
              style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '10px 10px', background: 'none', border: 0, cursor: 'pointer', textAlign: 'left' }} className="s-ink">
              <Plus size={15} className="s-green" /> {a.memberName}
            </button>
          ))}
        </div>
      )}
      {error && <div className="s-alert s-alert-error" style={{ marginTop: 12 }}>{error}</div>}
      
      {!loading && threads.length === 0 && <div className="s-card s-empty" style={{ marginTop: 14 }}>No messages from members yet.</div>}
      <div className="grid gap-2" style={{ marginTop: 14 }}>
        {threads.map(t => (
          <button key={t.memberId} className="s-card" onClick={() => setActive(t.memberId)}
            style={{ padding: 14, textAlign: 'left', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ width: 42, height: 42, borderRadius: '50%', background: 'var(--s-green-100)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontWeight: 700 }} className="s-green">
              {nameOf(t.memberId).trim().charAt(0).toUpperCase()}
            </span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span className="s-ink" style={{ display: 'block', fontWeight: t.unread ? 700 : 600, fontSize: 15 }}>{nameOf(t.memberId)}</span>
              <span className="s-muted" style={{ display: 'block', fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {t.last.sender === 'admin' ? 'You: ' : ''}{t.last.voiceId ? <><Mic size={13} style={{ verticalAlign: -2 }} /> Voice note ({Math.floor((t.last.voiceSeconds || 0) / 60)}:{String((t.last.voiceSeconds || 0) % 60).padStart(2, '0')})</> : t.last.body}
              </span>
            </span>
            <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, flexShrink: 0 }}>
              <span className="s-muted" style={{ fontSize: 11 }}>{timeOf(t.last.createdAt)}</span>
              {waiting(t.memberId) > 0 && <span className="s-pill s-pill-amber">{waiting(t.memberId)} order{waiting(t.memberId) > 1 ? 's' : ''}</span>}
              {t.unread > 0 && <span style={{ minWidth: 20, height: 20, padding: '0 6px', borderRadius: 10, background: 'var(--s-green-700)', color: '#fff', fontSize: 11, lineHeight: '20px', textAlign: 'center' }}>{t.unread}</span>}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
