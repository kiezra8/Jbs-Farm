import { useEffect, useRef, useState } from 'react'
import { Send, Mic, Trash2, Clock } from 'lucide-react'
import { OrderCard } from './MoneyOrders'
import VoiceNote, { useRecorder, canRecord, clock } from './VoiceNote'

const hhmm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
const dayKey = (iso) => new Date(iso).toDateString()
function dayLabel(iso) {
  const d = new Date(iso), today = new Date()
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return 'Today'
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' })
}

// WhatsApp ticks: one while sending, two grey when sent, two blue when read
function Ticks({ pending, read }) {
  if (pending) return <Clock size={12} />
  return (
    <svg width="16" height="11" viewBox="0 0 16 11" aria-label={read ? 'Read' : 'Sent'} style={{ color: read ? '#53bdeb' : 'currentColor' }}>
      <path d="M11.07.65 4.8 7.4 2.1 4.85.98 6.04l3.86 3.65L12.2 1.75z M15.02.65 8.75 7.4l-.8-.76-1.13 1.2 1.98 1.85L16.15 1.75z" fill="currentColor" />
    </svg>
  )
}

// The messages of one conversation. Each order shows as one card, next to the latest message about it.
export default function ChatRows({ messages, orders, side, onDone, payDetails, loadVoice }) {
  const byId = new Map(orders.map(o => [o.id, o]))
  const last = new Map(messages.filter(m => byId.has(m.orderId)).map(m => [m.orderId, m.id]))
  return messages.map((m, i) => {
    const prev = messages[i - 1]
    const newDay = !prev || dayKey(prev.createdAt) !== dayKey(m.createdAt)
    const mine = m.sender === side
    const tail = newDay || prev.sender !== m.sender
    const read = side === 'member' ? m.readByAdmin : m.readByMember
    return (
      <div key={m.id} style={{ display: 'contents' }}>
        {newDay && <div className="s-chat-day">{dayLabel(m.createdAt)}</div>}
        <div className={`s-bubble ${mine ? 'me' : 'them'} ${tail ? 'tail' : ''} ${m.voiceId || m.voicePending ? 'voice' : ''}`}>
          {m.voiceId || m.voicePending
            ? <VoiceNote id={m.voiceId} seconds={m.voiceSeconds} load={loadVoice} mine={mine} pending={m.pending} />
            : m.body}
          <span className="s-bubble-meta">
            {hhmm(m.createdAt)}
            {mine && <Ticks pending={m.pending} read={read} />}
          </span>
        </div>
        {last.get(m.orderId) === m.id && <OrderCard key={m.orderId} order={byId.get(m.orderId)} side={side} mine={mine} onDone={onDone} payDetails={payDetails} />}
      </div>
    )
  })
}

// The typing bar: a microphone when empty (tap to record a voice note), send when there is text
export function ChatInput({ value, onChange, onSend, onVoice, sending, placeholder = 'Message', autoFocus }) {
  const [error, setError] = useState('')
  const rec = useRecorder((blob, secs) => onVoice(blob, secs))
  const box = useRef(null)
  useEffect(() => { // grow with the text, up to 5 lines
    const el = box.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 120) + 'px'
  }, [value])

  const submit = (e) => { e?.preventDefault(); if (value.trim() && !sending) onSend() }
  const startRec = async () => { setError(''); try { await rec.start() } catch (x) { setError(x.message) } }
  const hasText = value.trim().length > 0

  return (
    <form className="s-chat-input" onSubmit={submit}>
      {error && <div className="s-chat-hint" role="alert" onClick={() => setError('')}>{error}</div>}
      <div className="s-chat-field">
        {rec.recording ? (
          <>
            <button type="button" className="s-chat-iconbtn" onClick={rec.cancel} aria-label="Delete recording"><Trash2 size={20} /></button>
            <span className="s-rec-dot" aria-hidden="true" />
            <span className="s-rec-time">{clock(rec.seconds)}</span>
            <span className="s-muted" style={{ fontSize: 13, marginLeft: 'auto', paddingRight: 8 }}>Recording…</span>
          </>
        ) : (
          <textarea ref={box} rows={1} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} maxLength={2000} autoFocus={autoFocus}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(pointer: fine)').matches) submit(e) }}
            aria-label="Type a message" />
        )}
      </div>
      {rec.recording
        ? <button type="button" className="s-chat-send" onClick={rec.send} aria-label="Send voice note"><Send size={20} /></button>
        : hasText || !onVoice || !canRecord()
          ? <button className="s-chat-send" disabled={!hasText || sending} aria-label="Send"><Send size={20} /></button>
          : <button type="button" className="s-chat-send" onClick={startRec} disabled={sending} aria-label="Record a voice note"><Mic size={21} /></button>}
    </form>
  )
}
