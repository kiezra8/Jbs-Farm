import { useEffect } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { CheckCircle2, UserPlus, KeyRound, MapPin, Phone, Mail, Clock, MessageCircle, ChevronRight, Sprout, Wallet, PieChart, ShoppingBasket } from 'lucide-react'
import { ABOUT, MEMBERSHIP, CONTACT, PRODUCTS, productBySlug } from './siteContent'
import { MediaTabs, ProductGrid } from './Home'
import { useMemberSession } from './useMemberSession'
import AboutSacco from './AboutSacco'

function useTop() { useEffect(() => { window.scrollTo(0, 0) }, []) }

function PageHead({ kicker, title, children }) {
  return (
    <div>
      {kicker && <div className="s-kicker">{kicker}</div>}
      <h1 className="s-h2" style={{ fontSize: 28, marginTop: 2 }}>{title}</h1>
      {children && <p className="s-muted" style={{ fontSize: 15, marginTop: 6, lineHeight: 1.6, maxWidth: 720 }}>{children}</p>}
    </div>
  )
}

function Breadcrumb({ items }) {
  return (
    <nav aria-label="Breadcrumb" className="s-muted" style={{ fontSize: 12.5, marginBottom: 10, display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
      {items.map(([label, to], i) => (
        <span key={to} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          {i > 0 && <ChevronRight size={12} />}
          {i < items.length - 1 ? <Link to={to} className="s-link" style={{ fontSize: 12.5 }}>{label}</Link> : <span>{label}</span>}
        </span>
      ))}
    </nav>
  )
}

function JoinBanner() {
  const { member } = useMemberSession()
  if (member) return null
  return (
    <div className="s-hero" style={{ marginTop: 28, display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center' }}>
      <div style={{ flex: 1, minWidth: 220 }}>
        <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: 20 }}>Grow with us</div>
        <div className="s-hero-muted" style={{ fontSize: 14, marginTop: 2 }}>Save, own shares and invest in dairy farming with fellow farmers.</div>
      </div>
      <Link to="/account?view=signup" className="s-btn" style={{ background: '#fff', color: 'var(--s-green-900)' }}><UserPlus size={17} /> Become a member</Link>
    </div>
  )
}

const pillarIcons = [Wallet, PieChart, Sprout, ShoppingBasket]

export function About() {
  useTop()
  return (
    <div className="s-wrap" style={{ paddingTop: 22, paddingBottom: 28 }}>
      <PageHead kicker="Who we are" title="About JB's Team 100 Modern Farmers SACCO">{ABOUT.intro}</PageHead>
      <img src="/site/jbs-team-100.jpg" alt="JB's Team 100 Modern Farmers SACCO logo" className="s-card"
        style={{ width: '100%', maxWidth: 560, marginTop: 20, padding: 12, display: 'block' }} />
      <h2 className="s-h2" style={{ marginTop: 28 }}>What we do</h2>
      <div className="grid gap-3 md:grid-cols-2" style={{ marginTop: 12 }}>
        {ABOUT.pillars.map((p, i) => {
          const Icon = pillarIcons[i % pillarIcons.length]
          return (
            <div key={p.title} className="s-card" style={{ padding: 16, display: 'flex', gap: 12 }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--s-green-100)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon size={20} className="s-green" /></div>
              <div>
                <h3 className="s-ink" style={{ fontWeight: 700, fontSize: 16 }}>{p.title}</h3>
                <p className="s-muted" style={{ fontSize: 14, marginTop: 3, lineHeight: 1.5 }}>{p.text}</p>
              </div>
            </div>
          )
        })}
      </div>
      <div style={{ marginTop: 28 }}>
        <AboutSacco showIntro={false} showMoreLink={false} largeLeaders />
      </div>
      <h2 className="s-h2" style={{ marginTop: 28 }}>Find us</h2>
      <div className="s-card" style={{ padding: 6, marginTop: 12, maxWidth: 560 }}>
        <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Kisakye Plaza, Kiwatule Ntinda Road, Kampala')}`} target="_blank" rel="noreferrer"
          className="flex gap-3 items-center" style={{ padding: 12, textDecoration: 'none' }}>
          <span style={{ width: 40, height: 40, borderRadius: 12, background: 'var(--s-green-100)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><MapPin size={18} className="s-green" /></span>
          <span><span className="s-muted" style={{ display: 'block', fontSize: 12 }}>Location</span><span className="s-ink" style={{ fontSize: 15 }}>{CONTACT.location}</span></span>
        </a>
        <a href={`tel:+256${CONTACT.phone.replace(/\D/g, '').replace(/^0/, '')}`} className="flex gap-3 items-center" style={{ padding: 12, textDecoration: 'none' }}>
          <span style={{ width: 40, height: 40, borderRadius: 12, background: 'var(--s-green-100)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Phone size={18} className="s-green" /></span>
          <span><span className="s-muted" style={{ display: 'block', fontSize: 12 }}>Phone</span><span className="s-link" style={{ fontSize: 15 }}>{CONTACT.phone}</span></span>
        </a>
      </div>
      <div className="flex flex-wrap gap-2" style={{ marginTop: 18 }}>
        <Link to="/products" className="s-btn s-btn-ghost">See our farm products</Link>
        <Link to="/membership" className="s-btn s-btn-ghost">How to join</Link>
      </div>
      <JoinBanner />
    </div>
  )
}

export function ProductsIndex() {
  useTop()
  const { member } = useMemberSession()
  return (
    <div className="s-wrap" style={{ paddingTop: 22, paddingBottom: 28 }}>
      <PageHead kicker="From our farm" title="Farm products">
        Produced on the SACCO farm. Tap a product to learn more and find out how to order.
      </PageHead>
      <div style={{ marginTop: 18 }}><ProductGrid /></div>
      <div className="s-card" style={{ marginTop: 24, padding: 16, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 200 }}>
          <div className="s-ink" style={{ fontWeight: 700 }}>Want to order?</div>
          <div className="s-muted" style={{ fontSize: 13.5 }}>{member ? 'Send us a message with what you need.' : 'Members can order in the app chat. Everyone else can call us: see our details on the About us page.'}</div>
        </div>
        <Link to={member ? '/chat' : '/about'} className="s-btn s-btn-primary"><MessageCircle size={17} /> {member ? 'Open chat' : 'Contact us'}</Link>
      </div>
    </div>
  )
}

export function ProductDetail() {
  const { slug } = useParams()
  const p = productBySlug(slug)
  const { member } = useMemberSession()
  useEffect(() => { window.scrollTo(0, 0) }, [slug])
  if (!p) return <Navigate to="/products" replace />
  const others = PRODUCTS.filter(x => x.key !== p.key)
  return (
    <div className="s-wrap" style={{ paddingTop: 18, paddingBottom: 28 }}>
      <Breadcrumb items={[['Home', '/'], ['Farm products', '/products'], [p.name, `/products/${p.key}`]]} />
      <div className="grid gap-6 md:grid-cols-2 items-start">
        <div className="s-product-card" style={{ aspectRatio: '4 / 3' }}><img src={p.image} alt={`${p.name} from JB's Team 100 SACCO farm`} /></div>
        <div>
          <div className="s-kicker">Farm product</div>
          <h1 className="s-h2" style={{ fontSize: 30, marginTop: 2 }}>{p.name}</h1>
          <p className="s-ink" style={{ fontSize: 16, marginTop: 6, fontWeight: 500 }}>{p.description}</p>
          {p.details.map((t, i) => <p key={i} className="s-muted" style={{ fontSize: 14.5, marginTop: 10, lineHeight: 1.6 }}>{t}</p>)}
          <h2 className="s-ink" style={{ fontWeight: 700, fontSize: 16, marginTop: 18 }}>Good for</h2>
          <ul style={{ marginTop: 8, padding: 0, listStyle: 'none' }}>
            {p.uses.map(u => <li key={u} className="s-ink flex items-center gap-2" style={{ fontSize: 14.5, marginTop: 6 }}><CheckCircle2 size={17} className="s-green" /> {u}</li>)}
          </ul>
          <Link to={member ? '/chat' : '/about'} className="s-btn s-btn-primary" style={{ marginTop: 18 }}>
            <MessageCircle size={17} /> {member ? `Order ${p.name.toLowerCase()} in chat` : `Ask about ${p.name.toLowerCase()}`}
          </Link>
        </div>
      </div>
      <h2 className="s-h2" style={{ marginTop: 32, fontSize: 20 }}>Other products</h2>
      <div className="grid grid-cols-3 gap-3" style={{ marginTop: 12 }}>
        {others.map(o => (
          <Link key={o.key} to={`/chat?order=${o.key}`} className="s-product" style={{ textDecoration: 'none' }}>
            <div className="s-product-card" style={{ aspectRatio: '1 / 1' }}><img src={o.image} alt={o.name} loading="lazy" /></div>
            <div className="s-product-name" style={{ fontSize: 15 }}>{o.name}</div>
          </Link>
        ))}
      </div>
    </div>
  )
}

export function Membership() {
  useTop()
  const { member } = useMemberSession()
  const List = ({ items }) => (
    <ul style={{ padding: 0, listStyle: 'none', marginTop: 8 }}>
      {items.map(t => <li key={t} className="s-ink flex gap-2" style={{ fontSize: 14.5, marginTop: 8 }}><CheckCircle2 size={18} className="s-green" style={{ flexShrink: 0, marginTop: 1 }} /> {t}</li>)}
    </ul>
  )
  return (
    <div className="s-wrap" style={{ paddingTop: 22, paddingBottom: 28 }}>
      <PageHead kicker="Membership" title="Become a member">
        Join the SACCO to save every month, own shares, invest in dairy cows through the investment club and follow your account on your phone.
      </PageHead>
      <div className="grid gap-3 md:grid-cols-2" style={{ marginTop: 20 }}>
        <div className="s-card" style={{ padding: 18 }}><h2 className="s-ink" style={{ fontWeight: 800, fontSize: 18 }}>Why join</h2><List items={MEMBERSHIP.benefits} /></div>
        <div className="s-card" style={{ padding: 18 }}><h2 className="s-ink" style={{ fontWeight: 800, fontSize: 18 }}>What you need</h2><List items={MEMBERSHIP.requirements} /></div>
      </div>
      <div className="s-card" style={{ padding: 18, marginTop: 12 }}>
        <h2 className="s-ink" style={{ fontWeight: 800, fontSize: 18 }}>How it works</h2>
        <ol style={{ padding: 0, listStyle: 'none', marginTop: 10 }}>
          {MEMBERSHIP.steps.map((t, i) => (
            <li key={t} className="flex gap-3 items-center" style={{ marginTop: 10 }}>
              <span style={{ width: 30, height: 30, borderRadius: 99, background: 'var(--s-green-700)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, flexShrink: 0 }}>{i + 1}</span>
              <span className="s-ink" style={{ fontSize: 14.5 }}>{t}</span>
            </li>
          ))}
        </ol>
      </div>
      {!member && (
        <div className="flex flex-wrap gap-2" style={{ marginTop: 18 }}>
          <Link to="/account?view=signup" className="s-btn s-btn-primary"><UserPlus size={17} /> Sign up now</Link>
          <Link to="/account?view=code" className="s-btn s-btn-ghost"><KeyRound size={17} /> I already have a code</Link>
        </div>
      )}
    </div>
  )
}

export function Gallery() {
  useTop()
  return (
    <div className="s-wrap" style={{ paddingTop: 22, paddingBottom: 28 }}>
      <PageHead title="Life at the SACCO">
        See what happens on the farm and in the SACCO.
      </PageHead>
      <div style={{ marginTop: 18 }}><MediaTabs /></div>
      <JoinBanner />
    </div>
  )
}

export function Contact() {
  useTop()
  const { member } = useMemberSession()
  const rows = [
    CONTACT.location && { icon: MapPin, label: 'Location', value: CONTACT.location },
    CONTACT.phone && { icon: Phone, label: 'Phone', value: CONTACT.phone, href: `tel:${CONTACT.phone.replace(/\s/g, '')}` },
    CONTACT.whatsapp && { icon: MessageCircle, label: 'WhatsApp', value: `+${CONTACT.whatsapp}`, href: `https://wa.me/${CONTACT.whatsapp}` },
    CONTACT.email && { icon: Mail, label: 'Email', value: CONTACT.email, href: `mailto:${CONTACT.email}` },
    CONTACT.hours && { icon: Clock, label: 'Opening hours', value: CONTACT.hours },
  ].filter(Boolean)
  return (
    <div className="s-wrap" style={{ paddingTop: 22, paddingBottom: 28 }}>
      <PageHead kicker="Get in touch" title="Contact us">
        Ask about membership, savings and shares, or order milk, yoghurt, manure and feeds from our farm.
      </PageHead>
      <div className="s-card" style={{ padding: 6, marginTop: 18, maxWidth: 560 }}>
        {rows.map(({ icon: Icon, label, value, href }) => (
          <div key={label} className="flex gap-3 items-center" style={{ padding: 12 }}>
            <div style={{ width: 40, height: 40, borderRadius: 12, background: 'var(--s-green-100)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon size={18} className="s-green" /></div>
            <div>
              <div className="s-muted" style={{ fontSize: 12 }}>{label}</div>
              {href ? <a href={href} className="s-link" style={{ fontSize: 15 }}>{value}</a> : <div className="s-ink" style={{ fontSize: 15 }}>{value}</div>}
            </div>
          </div>
        ))}
      </div>
      <div className="s-card" style={{ marginTop: 12, padding: 16, maxWidth: 560, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 200 }}>
          <div className="s-ink" style={{ fontWeight: 700 }}>{member ? 'Message us in the app' : 'Already a member?'}</div>
          <div className="s-muted" style={{ fontSize: 13.5 }}>{member ? 'Our team replies in the chat.' : 'Log in with your member code to chat with us directly.'}</div>
        </div>
        <Link to={member ? '/chat' : '/account?view=code'} className="s-btn s-btn-primary"><MessageCircle size={17} /> {member ? 'Open chat' : 'Log in'}</Link>
      </div>
      <JoinBanner />
    </div>
  )
}

// Privacy policy (required for the Google Play listing)
export function Privacy() {
  useTop()
  const H = ({ children }) => <h2 className="s-h2" style={{ marginTop: 22, fontSize: 18 }}>{children}</h2>
  const P = ({ children }) => <p className="s-muted" style={{ fontSize: 14.5, marginTop: 6, lineHeight: 1.6 }}>{children}</p>
  return (
    <div className="s-wrap" style={{ paddingTop: 22, paddingBottom: 28, maxWidth: 760 }}>
      <PageHead title="Privacy policy">How JB's Team 100 Modern Farmers SACCO collects, uses and protects your information. Last updated 22 December 2026.</PageHead>
      <H>Information we collect</H>
      <P>When you apply to become a member we collect your full name, phone number, email address (optional), national ID number, date of birth, gender, address, occupation and a photo of you, together with your next of kin's name, phone number, relationship, national ID number and photo.</P>
      <P>For members we also keep records of savings, shares, investment club contributions and other SACCO transactions, the savings plans you create, and the messages you send in the app chat. If you sign in with Google we receive only your name and email address from Google.</P>
      <P>When you order a deposit, withdrawal or share purchase in the chat we keep the amount, what it is for, how you pay or want to be paid (MTN Mobile Money, Airtel Money, bank or cash), the transaction ID or receipt number of your payment, the phone number or bank account you ask us to pay into, and the reason you give. You pay and receive money through your mobile money provider or bank, outside the app: the app never asks for your PIN, password or card details, and nobody from the SACCO will ever ask you for them.</P>
      <H>How we use it</H>
      <P>We use this information only to review membership applications, identify members, keep accurate savings and share records, carry out the deposits and withdrawals you order, check that a payout goes to the right person, prepare statements, reply to your messages and share SACCO news with members. We do not sell your information and we do not use it for advertising.</P>
      <H>Who can see it</H>
      <P>Your details and records are seen only by you and by the SACCO's authorised staff. Information is shared with others only when the law requires it.</P>
      <H>How it is stored and protected</H>
      <P>Information is stored securely with our cloud database provider (Supabase) and sent over encrypted connections. Access to member records is limited to the SACCO's authorised staff.</P>
      <H>How long we keep it</H>
      <P>We keep member records for as long as you are a member and afterwards for as long as the law and SACCO rules require. Declined applications are deleted when they are no longer needed.</P>
      <H>Your rights</H>
      <P>Under Uganda's Data Protection and Privacy Act, 2019 you may ask to see the information we hold about you, ask us to correct it, or ask us to delete it where the law allows. To do so, call us on {CONTACT.phone} or visit us at {CONTACT.location}.</P>
      <P>You can delete your app account yourself at any time: in the app open My details and press Delete my account, or use the <Link to="/delete-account" className="s-link">delete your account</Link> page.</P>
      <H>Children</H>
      <P>Membership is for adults. We do not knowingly collect information from children.</P>
      <H>Changes</H>
      <P>If we change this policy we will update this page and the date above.</P>
    </div>
  )
}
