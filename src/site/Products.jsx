import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { MessageCircle } from 'lucide-react'
import { PRODUCTS } from './siteContent'
import { useMemberSession } from './useMemberSession'

export default function Products() {
  const { hash } = useLocation()
  const { member } = useMemberSession()

  useEffect(() => {
    if (!hash) { window.scrollTo(0, 0); return }
    const el = document.getElementById(hash.slice(1))
    if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }, [hash])

  return (
    <div className="s-wrap" style={{ paddingTop: 20, paddingBottom: 24 }}>
      <div className="s-kicker">From our farm</div>
      <div className="s-h2" style={{ fontSize: 26 }}>Farm products</div>
      <p className="s-muted" style={{ fontSize: 14.5, marginTop: 4 }}>
        Produced on the SACCO farm. Chat with us to order or ask about availability.
      </p>

      <div className="s-products" style={{ marginTop: 18 }}>
        {PRODUCTS.map(p => (
          <div key={p.key} id={p.key} className="s-product" style={{ scrollMarginTop: 76 }}>
            <div className="s-product-card"><img src={p.image} alt={p.name} loading="lazy" /></div>
            <div className="s-product-name">{p.name}</div>
            <div className="s-product-text" style={{ lineHeight: 1.5 }}>{p.description}</div>
          </div>
        ))}
      </div>

      <div className="s-card" style={{ marginTop: 24, padding: 16, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 200 }}>
          <div className="s-ink" style={{ fontWeight: 700 }}>Want to order?</div>
          <div className="s-muted" style={{ fontSize: 13.5 }}>
            {member ? 'Send the admin a message with what you need.' : 'Members can order directly through the in-app chat.'}
          </div>
        </div>
        <Link to={member ? '/chat' : '/account'} className="s-btn s-btn-primary"><MessageCircle size={17} /> {member ? 'Open chat' : 'Log in to chat'}</Link>
      </div>
    </div>
  )
}
