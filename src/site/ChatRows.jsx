import { OrderCard } from './MoneyOrders'

const timeOf = (iso) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

// The messages of one conversation. Each order shows as one card, next to the latest message about it.
export default function ChatRows({ messages, orders, side, onDone, payDetails }) {
  const byId = new Map(orders.map(o => [o.id, o]))
  const last = new Map(messages.filter(m => byId.has(m.orderId)).map(m => [m.orderId, m.id]))
  return messages.map(m => (
    <div key={m.id} style={{ display: 'contents' }}>
      <div className={`s-bubble ${m.sender === side ? 'me' : 'them'}`}>
        {m.body}
        <span className="s-bubble-time">{side === 'member' && m.sender === 'admin' ? 'Admin · ' : ''}{timeOf(m.createdAt)}</span>
      </div>
      {last.get(m.orderId) === m.id && <OrderCard key={m.orderId} order={byId.get(m.orderId)} side={side} mine={m.sender === side} onDone={onDone} payDetails={payDetails} />}
    </div>
  ))
}
