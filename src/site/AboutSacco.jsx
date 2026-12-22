import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Quote } from 'lucide-react'
import { listLeaders } from './contentApi'
import { useLiveRefresh } from './useLiveRefresh'
import { ABOUT } from './siteContent'

function LeaderCardLarge({ leader, initials }) {
  return (
    <figure className="s-leader-lg" style={{ margin: 0 }}>
      <div className="s-leader-lg-band" />
      <div className="s-leader-lg-body">
        {leader.photoUrl
          ? <img className="s-leader-lg-photo" src={leader.photoUrl} alt={`${leader.name || leader.label}, ${leader.label} of JB's Team 100 Modern Farmers SACCO`} loading="lazy" />
          : <div className="s-leader-lg-photo s-leader-initials" style={{ fontSize: 46 }}>{initials}</div>}
        <span className="s-leader-lg-role">{leader.label}</span>
        {leader.name && <figcaption className="s-leader-lg-name">{leader.name}</figcaption>}
        {leader.message && (
          <blockquote className="s-leader-lg-quote">
            <Quote size={22} className="s-green" style={{ opacity: 0.45 }} />
            <p>{leader.message}</p>
          </blockquote>
        )}
      </div>
    </figure>
  )
}

function LeaderCard({ leader, large }) {
  const initials = (leader.name || leader.label).split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()
  if (large) return <LeaderCardLarge leader={leader} initials={initials} />
  return (
    <figure className="s-card s-leader" style={{ margin: 0 }}>
      {leader.photoUrl
        ? <img className="s-leader-photo" src={leader.photoUrl} alt={`${leader.name || leader.label}, ${leader.label} of JB's Team 100 Modern Farmers SACCO`} loading="lazy" />
        : <div className="s-leader-photo s-leader-initials">{initials}</div>}
      <span className="s-pill s-pill-brown" style={{ marginTop: 12 }}>{leader.label}</span>
      {leader.name && <figcaption className="s-ink" style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: 18, marginTop: 6 }}>{leader.name}</figcaption>}
      {leader.message && (
        <blockquote style={{ margin: '10px 0 0', position: 'relative' }}>
          <Quote size={18} className="s-green" style={{ opacity: 0.35, margin: '0 auto 4px' }} />
          <p className="s-muted" style={{ fontSize: 14, lineHeight: 1.6, fontStyle: 'italic' }}>{leader.message}</p>
        </blockquote>
      )}
    </figure>
  )
}

/** "About the SACCO": short intro + chairman, manager and secretary. */
export default function AboutSacco({ showIntro = true, headingLevel = 'h2', showMoreLink = true, largeLeaders = false }) {
  const [leaders, setLeaders] = useState([])
  useEffect(() => { listLeaders().then(setLeaders) }, [])
  useLiveRefresh(() => listLeaders().then(setLeaders).catch(() => {}), 120000)
  const shown = leaders.filter(l => l.name || l.message || l.photoUrl)
  const H = headingLevel

  return (
    <div>
      <div className="s-section-head">
        <H className="s-h2">About the SACCO</H>
        {showMoreLink && <Link to="/about" className="s-link">Read more</Link>}
      </div>
      {showIntro && <p className="s-muted" style={{ fontSize: 15, lineHeight: 1.6, maxWidth: 760, marginTop: -4 }}>{ABOUT.intro}</p>}
      {shown.length > 0 && (
        <>
          <div className="s-kicker" style={{ marginTop: 18 }}>Our leadership</div>
          <div className={largeLeaders ? 's-leaders-lg' : 's-leaders'}>{shown.map(l => <LeaderCard key={l.role} leader={l} large={largeLeaders} />)}</div>
        </>
      )}
    </div>
  )
}
