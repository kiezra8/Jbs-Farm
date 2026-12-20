import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Send, MessageCircle, LogIn, Loader2, ShoppingBasket, X } from 'lucide-react'
import { productBySlug } from './siteContent'
import { useMemberSession } from './useMemberSession'
import { listMessages, sendMessage, markChatRead, subscribeChat } from './memberApi'
import { useAuthStore } from '../store/useAuthStore'
import AdminChat from './AdminChat'

const timeOf = (iso) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export default function Chat() {
  const isAdmin = useAuthStore(s => s.isAuthenticated)
  return isAdmin ? <AdminChat /> : <MemberChat />
}

// Shown in the chat when someone taps a farm product: send an order in one tap.
function OrderCard({ product, onSend, onClose, sending }) {
  const [qty, setQty] = useState('')
  const [note, setNote] = useState('')
  const submit = (e) => {
    e.preventDefault()
    onSend(`ORDER: ${product.name}\nQuantity: ${qty.trim()}${note.trim() ? `\nNote: ${note.trim()}` : ''}`)
  }
  return (
    <form onSubmit={submit} className="s-card" style={{ padding: 12, margin: '10px 0 4px', display: 'grid', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <img src={product.image} alt="" style={{ width: 56, height: 56, borderRadius: 12, objectFit: 'cover', flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="s-ink" style={{ fontWeight: 700, fontSize: 16 }}>Order {product.name}</div>
          <div className="s-muted" style={{ fontSize: 13 }}>{product.short}</div>
        </div>
        <button type="button" onClick={onClose} aria-label="Close order" style={{ background: 'none', border: 0, cursor: 'pointer', padding: 6 }} className="s-muted"><X size={18} /></button>
      </div>
      <input className="s-input" value={qty} onChange={e => setQty(e.target.value)} placeholder="How much? e.g. 5 litres, 2 bags" required />
      <input className="s-input" value={note} onChange={e => setNote(e.target.value)} placeholder="Delivery place or note (optional)" />
      <button className="s-btn s-btn-primary" disabled={!qty.trim() || sending}>
        {sending ? <Loader2 size={17} className="s-spin" /> : <ShoppingBasket size={17} />} Order
      </button>
    </form>
  )
}

function MemberChat() {
  const { member } = useMemberSession()
  const [params, setParams] = useSearchParams()
  const orderProduct = productBySlug(params.get('order') || '')
  const closeOrder = () => setParams({}, { replace: true })
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const bottomRef = useRef(null)

  const load = async () => {
    try {
      const rows = await listMessages(member.memberId)
      setMessages(rows)
      setError('')
      if (rows.some(m => m.sender === 'admin' && !m.readByMember)) markChatRead(member.memberId, 'member')
    } catch (e) { setError(e.message) } finally { setLoading(false) }
  }

  useEffect(() => {
    if (!member) return
    load()
    const unsub = subscribeChat(member.memberId, load)
    const t = setInterval(load, 10000) // backup in case realtime is unavailable
    return () => { unsub(); clearInterval(t) }
  }, [member?.memberId])

  useEffect(() => { bottomRef.current?.scrollIntoView({ block: 'end' }) }, [messages.length])

  if (!member) {
    return (
      <div className="s-wrap" style={{ paddingTop: 40 }}>
        <div className="s-card" style={{ padding: 24, textAlign: 'center', maxWidth: 440, margin: '0 auto' }}>
          <div style={{ width: 56, height: 56, borderRadius: 16, background: 'var(--s-green-100)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto' }}>
            <MessageCircle size={26} className="s-green" />
          </div>
          <div className="s-h2" style={{ marginTop: 12, fontSize: 20 }}>{orderProduct ? `Order ${orderProduct.name}` : 'Chat with the SACCO admin'}</div>
          <p className="s-muted" style={{ fontSize: 14, marginTop: 6 }}>{orderProduct ? 'Log in with your member code to place your order in the chat.' : 'Log in with your member code to send and receive messages.'}</p>
          <Link to="/account" className="s-btn s-btn-primary" style={{ marginTop: 16 }}><LogIn size={17} /> Log in</Link>
        </div>
      </div>
    )
  }

  const sendOrder = async (body) => {
    setSending(true)
    try {
      await sendMessage(member.memberId, 'member', body)
      closeOrder()
      await load()
    } catch (err) { setError(err.message) } finally { setSending(false) }
  }

  const send = async (e) => {
    e.preventDefault()
    if (!text.trim() || sending) return
    setSending(true)
    try {
      await sendMessage(member.memberId, 'member', text)
      setText('')
      await load()
    } catch (err) { setError(err.message) } finally { setSending(false) }
  }

  return (
    <div className="s-wrap s-chat">
      <div style={{ paddingTop: 14 }}>
        <div className="s-h2" style={{ fontSize: 20 }}>Chat with the admin</div>
        <div className="s-muted" style={{ fontSize: 13 }}>Questions about savings, shares, orders or anything else.</div>
      </div>
      <div className="s-chat-scroll">
        {loading && <div className="s-empty"><Loader2 size={20} className="s-spin" /></div>}
        {!loading && messages.length === 0 && <div className="s-empty">No messages yet. Send the admin your first message.</div>}
        {messages.map(m => (
          <div key={m.id} className={`s-bubble ${m.sender === 'member' ? 'me' : 'them'}`}>
            {m.body}
            <span className="s-bubble-time">{m.sender === 'admin' ? 'Admin · ' : ''}{timeOf(m.createdAt)}</span>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
      {error && <div className="s-alert s-alert-error" style={{ marginBottom: 8 }}>{error}</div>}
      {orderProduct && <OrderCard product={orderProduct} onSend={sendOrder} onClose={closeOrder} sending={sending} />}
      <form className="s-chat-input" onSubmit={send}>
        <input className="s-input" value={text} onChange={e => setText(e.target.value)} placeholder="Type a message…" maxLength={2000} />
        <button className="s-btn s-btn-primary" disabled={!text.trim() || sending} aria-label="Send"><Send size={18} /></button>
      </form>
    </div>
  )
}
