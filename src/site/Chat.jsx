import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { MessageCircle, LogIn, Loader2, ShoppingBasket, X } from 'lucide-react'
import { productBySlug } from './siteContent'
import { useMemberSession } from './useMemberSession'
import { getMyChat, sendMyMessage, markMyChatRead, sendMyVoice, getMyVoice } from './memberApi'
import { useAuthStore } from '../store/useAuthStore'
import AdminChat from './AdminChat'
import ChatRows, { ChatInput } from './ChatRows'
import { OrderSheet, ORDER_BUTTONS } from './MoneyOrders'

export default function Chat() {
  const isAdmin = useAuthStore(s => s.isAuthenticated)
  return isAdmin ? <AdminChat /> : <MemberChat />
}

// Shown in the chat when someone taps a farm product: send an order in one tap.
function ProductOrder({ product, onSend, onClose, sending }) {
  const [qty, setQty] = useState('')
  const [note, setNote] = useState('')
  const submit = (e) => {
    e.preventDefault()
    onSend(`ORDER: ${product.name}\nQuantity: ${qty.trim()}${note.trim() ? `\nNote: ${note.trim()}` : ''}`)
  }
  return (
    <form onSubmit={submit} className="s-card s-product-order" style={{ padding: 12, margin: '10px 0 4px', display: 'grid', gap: 10 }}>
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
  const action = params.get('do') || ''
  const [messages, setMessages] = useState([])
  const [orders, setOrders] = useState([])
  const [text, setText] = useState(action === 'details' ? 'Please change my details: ' : '')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [pending, setPending] = useState([]) // sent from this phone, not yet back from the SACCO's side
  const bottomRef = useRef(null)

  const load = async () => {
    try {
      const { rows, orders: mine } = await getMyChat()
      setMessages(rows)
      setOrders(mine)
      setError('')
      if (rows.some(m => m.sender === 'admin' && !m.readByMember)) markMyChatRead().catch(() => {})
    } catch (e) { setError(e.message) } finally { setLoading(false) }
  }

  useEffect(() => {
    if (!member) return
    load()
    const t = setInterval(() => { if (!document.hidden) load() }, 5000)
    return () => clearInterval(t)
  }, [member?.memberId])

  useEffect(() => { bottomRef.current?.scrollIntoView({ block: 'end' }) }, [messages.length, pending.length])

  if (!member) {
    return (
      <div className="s-wrap s-member" style={{ paddingTop: 40 }}>
        <div className="s-card" style={{ padding: 24, textAlign: 'center', maxWidth: 440, margin: '0 auto' }}>
          <div style={{ width: 56, height: 56, borderRadius: 16, background: 'var(--s-green-100)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto' }}>
            <MessageCircle size={26} className="s-green" />
          </div>
          <div className="s-h2" style={{ marginTop: 12, fontSize: 20 }}>{orderProduct ? `Order ${orderProduct.name}` : 'Chat with the SACCO'}</div>
          <p className="s-muted" style={{ fontSize: 14, marginTop: 6 }}>{orderProduct ? 'Log in with your member code to place your order in the chat.' : 'Log in with your member code to send and receive messages.'}</p>
          <Link to="/account" className="s-btn s-btn-primary" style={{ marginTop: 16 }}><LogIn size={17} /> Log in</Link>
        </div>
      </div>
    )
  }

  const sendOrder = async (body) => {
    setSending(true)
    try {
      await sendMyMessage(body)
      closeOrder()
      await load()
    } catch (err) { setError(err.message) } finally { setSending(false) }
  }

  // WhatsApp style: the message shows at once with a clock, then gets its ticks
  const optimistic = async (msg, run, undo) => {
    const tmp = { id: 'tmp-' + Date.now(), sender: 'member', createdAt: new Date().toISOString(), pending: true, ...msg }
    setPending(p => [...p, tmp]); setError('')
    try { await run(); await load() } catch (err) { setError(err.message); undo?.() } finally { setPending(p => p.filter(x => x.id !== tmp.id)) }
  }
  const send = () => {
    const body = text.trim()
    if (!body) return
    setText('')
    optimistic({ body }, () => sendMyMessage(body), () => setText(body))
  }
  const sendVoice = (blob, secs) => optimistic({ body: 'Voice note', voicePending: true, voiceSeconds: Math.round(secs) }, () => sendMyVoice(blob, secs))

  return (
    <div className="s-wrap s-chat s-member">
      <div className="s-chat-head">
        <img src="/site/jbs-emblem.png" alt="" className="s-chat-avatar" />
        <div style={{ minWidth: 0 }}>
          <div className="s-chat-title">JB's Team 100 SACCO</div>
          <div className="s-chat-sub">Deposit, withdraw, buy shares or ask anything</div>
        </div>
      </div>
      <div className="s-chat-tools">
        <div className="s-quick" role="group" aria-label="Place an order">
          {ORDER_BUTTONS.map(({ key, label, Icon }) => <button key={key} onClick={() => setParams({ do: key }, { replace: true })}><Icon size={16} /> {label}</button>)}
        </div>
      </div>
      <div className="s-chat-scroll">
        
        {!loading && messages.length === 0 && !pending.length && <div className="s-chat-day" style={{ marginTop: 24 }}>No messages yet. Send the SACCO your first message.</div>}
        <ChatRows messages={[...messages, ...pending]} orders={orders} side="member" onDone={load} loadVoice={getMyVoice} />
        <div ref={bottomRef} />
      </div>
      {error && <div className="s-alert s-alert-error" style={{ marginBottom: 8 }}>{error}</div>}
      {ORDER_BUTTONS.some(b => b.key === action) && <OrderSheet key={action} action={action} investmentId={params.get('phase')} onClose={closeOrder} onPlaced={async () => { closeOrder(); await load() }} />}
      {orderProduct && <ProductOrder product={orderProduct} onSend={sendOrder} onClose={closeOrder} sending={sending} />}
      <ChatInput value={text} onChange={setText} onSend={send} onVoice={sendVoice} />
    </div>
  )
}
