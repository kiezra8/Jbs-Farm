import { useEffect, useRef, useState } from 'react'
import { Play, Pause, Loader2, Mic } from 'lucide-react'

export const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

// Recording a voice note (WhatsApp style): start → stop(send) or stop(cancel). Max 3 minutes.
const MAX_SECONDS = 180
const pickType = () => {
  if (typeof MediaRecorder === 'undefined') return null
  return ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'].find(t => MediaRecorder.isTypeSupported?.(t)) || ''
}
export const canRecord = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && pickType() !== null

export function useRecorder(onDone) {
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const r = useRef({})
  const done = useRef(onDone)
  done.current = onDone

  const finish = (send) => {
    const s = r.current
    if (!s.rec) return
    s.send = send
    clearInterval(s.timer)
    if (s.rec.state !== 'inactive') s.rec.stop()
    setRecording(false)
  }

  const start = async () => {
    if (!canRecord()) throw new Error('This phone or browser cannot record voice notes. Please type your message.')
    let stream
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }) } catch {
      throw new Error('Allow the microphone to send voice notes (in your phone settings for this app).')
    }
    const type = pickType()
    const rec = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32000 })
    const chunks = []
    const began = Date.now()
    r.current = { rec, send: false }
    rec.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data) }
    rec.onstop = () => {
      stream.getTracks().forEach(t => t.stop())
      const secs = Math.min(MAX_SECONDS, (Date.now() - began) / 1000)
      if (r.current.send && secs >= 0.8 && chunks.length) done.current(new Blob(chunks, { type: rec.mimeType || type || 'audio/webm' }), secs)
      r.current = {}
    }
    rec.start(250)
    setSeconds(0); setRecording(true)
    r.current.timer = setInterval(() => {
      const secs = (Date.now() - began) / 1000
      setSeconds(secs)
      if (secs >= MAX_SECONDS) finish(true)
    }, 200)
  }

  useEffect(() => () => finish(false), []) // leaving the chat drops an unfinished recording
  return { recording, seconds, start, send: () => finish(true), cancel: () => finish(false) }
}

// A voice note in a bubble: the sound is downloaded the first time it is played
const loaded = new Map()
export default function VoiceNote({ id, seconds = 0, load, mine, pending }) {
  const [url, setUrl] = useState(loaded.get(id) || '')
  const [busy, setBusy] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [at, setAt] = useState(0)
  const [error, setError] = useState('')
  const audio = useRef(null)

  const toggle = async () => {
    if (pending) return
    setError('')
    if (playing) { audio.current?.pause(); return }
    let src = url
    if (!src) {
      setBusy(true)
      try { src = await load(id); loaded.set(id, src); setUrl(src) } catch (e) { setError(e.message || 'Could not load'); setBusy(false); return }
      setBusy(false)
    }
    const a = audio.current
    if (a.src !== src) a.src = src
    try { await a.play() } catch { setError('This voice note cannot be played on this phone.') }
  }

  const total = seconds || audio.current?.duration || 0
  const pct = total ? Math.min(100, (at / total) * 100) : 0
  return (
    <div className={`s-voice ${mine ? 'mine' : ''}`}>
      <button type="button" className="s-voice-play" onClick={toggle} aria-label={playing ? 'Pause voice note' : 'Play voice note'} disabled={pending}>
        {busy || pending ? <Loader2 size={20} className="s-spin" /> : playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
      </button>
      <div className="s-voice-body">
        <div className="s-voice-track"><div className="s-voice-fill" style={{ width: `${pct}%` }} /><div className="s-voice-dot" style={{ left: `${pct}%` }} /></div>
        <div className="s-voice-info">{error || clock(playing || at ? at : total)}</div>
      </div>
      <span className="s-voice-mic"><Mic size={14} /></span>
      <audio ref={audio} preload="none"
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setAt(0) }} onTimeUpdate={e => setAt(e.currentTarget.currentTime)} />
    </div>
  )
}
