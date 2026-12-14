'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'

type Proposal = { service_type: string; summary: string; requested_for: string; pickup_address?: string; destination?: string; details?: string }
type Msg = { role: 'user' | 'assistant'; text: string; local?: boolean; proposal?: Proposal; state?: 'open' | 'done' | 'dismissed' }

const LABEL: Record<string, string> = {
  transport: 'Ride', meals: 'Meals', home_service: 'Home help', telehealth: 'Telehealth visit',
  tech_help: 'Tech help', companionship: 'Companionship', legal_financial: 'Legal or financial help', roadside: 'Roadside help',
}
const GREETING = "Hi, I'm Quinn, an AI assistant. Tell me what you need help with, like a ride, a visit, or help at home."

function when(local: string) {
  const d = new Date(local)
  return isNaN(+d) ? local : d.toLocaleString('en-US', { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

export default function QuinnChat() {
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([{ role: 'assistant', text: GREETING, local: true }])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const bottom = useRef<HTMLDivElement>(null)
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs, open])

  async function send() {
    const t = text.trim()
    if (!t || busy) return
    const next: Msg[] = [...msgs.map((m) => (m.proposal && m.state === 'open' ? { ...m, state: 'dismissed' as const } : m)), { role: 'user', text: t }]
    setMsgs(next); setText(''); setBusy(true)
    try {
      const r = await fetch('/api/quinn/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
        body: JSON.stringify({ messages: next.filter((m) => !m.local).map((m) => ({ role: m.role, content: m.text })) }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) setMsgs((p) => [...p, { role: 'assistant', text: j.error || 'Something went wrong. Please call (650) 760-9680.', local: true }])
      else setMsgs((p) => [...p, { role: 'assistant', text: j.reply, proposal: j.proposal || undefined, state: j.proposal ? 'open' : undefined }])
    } catch {
      setMsgs((p) => [...p, { role: 'assistant', text: 'I could not connect. Please try again or call (650) 760-9680.', local: true }])
    } finally { setBusy(false) }
  }

  async function confirm(i: number) {
    const p = msgs[i].proposal!
    setBusy(true)
    const details: Record<string, string> = { description: p.summary, source: 'quinn_chat', date_time: p.requested_for }
    if (p.pickup_address) { details.pickup_address = p.pickup_address; details.pickup = p.pickup_address }
    if (p.destination) details.destination = p.destination
    if (p.details) details.notes = p.details
    try {
      const r = await fetch('/api/services', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
        body: JSON.stringify({ service_type: p.service_type, requested_for: new Date(p.requested_for).toISOString(), booking_details: details, notes: p.summary }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) {
        setMsgs((m) => [...m, { role: 'assistant', text: (j.error || 'That did not go through.') + ' You can also call (650) 760-9680.', local: true }])
      } else {
        setMsgs((m) => [...m.map((x, k) => (k === i ? { ...x, state: 'done' as const } : x)),
          { role: 'assistant', text: 'Your request is in. Our care team will confirm the details with you. You can follow it under My Requests.', local: true }])
      }
    } catch {
      setMsgs((m) => [...m, { role: 'assistant', text: 'I could not send that. Please try again or call (650) 760-9680.', local: true }])
    } finally { setBusy(false) }
  }

  const pill: React.CSSProperties = { fontFamily: 'var(--font-body)', fontSize: 14, fontWeight: 600, padding: '10px 16px', borderRadius: 999, border: 0, cursor: 'pointer', boxShadow: '0 2px 8px rgba(0,0,0,0.15)', background: 'var(--color-teal)', color: '#fff', whiteSpace: 'nowrap' }

  return (
    <>
      <button onClick={() => setOpen(true)} style={pill} aria-label="Chat with Quinn">💬 Chat with Quinn</button>
      {open && (
        <div role="dialog" aria-label="Chat with Quinn" style={{ position: 'fixed', right: 16, bottom: 'calc(16px + env(safe-area-inset-bottom, 0px))', zIndex: 60, width: 'min(400px, calc(100vw - 32px))', height: 'min(600px, 82vh)', background: '#fff', borderRadius: 16, boxShadow: '0 8px 32px rgba(0,0,0,0.25)', display: 'flex', flexDirection: 'column', overflow: 'hidden', fontFamily: 'var(--font-body)' }}>
          <div style={{ background: 'var(--color-navy)', color: '#fff', padding: '14px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 22 }}>Quinn</div>
              <div style={{ fontSize: 13, opacity: 0.8 }}>AI assistant · (650) 760-9680</div>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Close chat" style={{ background: 'none', border: 0, color: '#fff', fontSize: 28, cursor: 'pointer', minWidth: 44, minHeight: 44 }}>×</button>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 12, background: 'var(--color-cream)' }}>
            {msgs.map((m, i) => (
              <div key={i} style={{ alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '88%' }}>
                <div style={{ padding: '10px 14px', borderRadius: 14, fontSize: 17, lineHeight: 1.45, background: m.role === 'user' ? 'var(--color-teal)' : '#fff', color: m.role === 'user' ? '#fff' : 'var(--color-text-primary)', border: m.role === 'user' ? 0 : '1px solid var(--color-warm-grey)' }}>
                  {m.text}
                </div>
                {m.proposal && m.state !== 'dismissed' && (
                  <div style={{ marginTop: 8, padding: 14, borderRadius: 14, background: '#fff', border: '2px solid var(--color-teal)' }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-teal)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Please check this request</div>
                    <div style={{ fontSize: 18, fontWeight: 600, color: 'var(--color-navy)', margin: '4px 0' }}>{LABEL[m.proposal.service_type] ?? m.proposal.service_type}</div>
                    <div style={{ fontSize: 16, color: 'var(--color-text-secondary)' }}>{m.proposal.summary}</div>
                    <div style={{ fontSize: 16, marginTop: 6 }}><strong>When:</strong> {when(m.proposal.requested_for)}</div>
                    {m.proposal.pickup_address && <div style={{ fontSize: 16 }}><strong>Pickup:</strong> {m.proposal.pickup_address}</div>}
                    {m.proposal.destination && <div style={{ fontSize: 16 }}><strong>To:</strong> {m.proposal.destination}</div>}
                    {m.state === 'done' ? (
                      <div style={{ marginTop: 10, fontSize: 16, color: 'var(--color-teal)', fontWeight: 600 }}>✓ Sent. <Link href="/member-portal" style={{ color: 'var(--color-teal)' }}>See My Requests</Link></div>
                    ) : (
                      <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                        <button disabled={busy} onClick={() => confirm(i)} style={{ minHeight: 48, padding: '0 18px', fontSize: 17, fontWeight: 600, color: '#fff', background: 'var(--color-navy)', border: 0, borderRadius: 10, cursor: 'pointer', opacity: busy ? 0.6 : 1 }}>Yes, request this</button>
                        <button disabled={busy} onClick={() => setMsgs((p) => p.map((x, k) => (k === i ? { ...x, state: 'dismissed' } : x)))} style={{ minHeight: 48, padding: '0 18px', fontSize: 17, fontWeight: 600, color: 'var(--color-navy)', background: '#fff', border: '1.5px solid var(--color-navy)', borderRadius: 10, cursor: 'pointer' }}>Change something</button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
            {busy && <div style={{ fontSize: 15, color: 'var(--color-text-muted)' }}>Quinn is typing…</div>}
            <div ref={bottom} />
          </div>
          <form onSubmit={(e) => { e.preventDefault(); send() }} style={{ display: 'flex', gap: 8, padding: 12, borderTop: '1px solid var(--color-warm-grey)', background: '#fff' }}>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type here…" maxLength={500} aria-label="Message to Quinn" style={{ flex: 1, minWidth: 0, minHeight: 48, padding: '0 14px', fontSize: 17, border: '1.5px solid var(--color-warm-grey)', borderRadius: 10, fontFamily: 'var(--font-body)' }} />
            <button type="submit" disabled={busy || !text.trim()} style={{ minHeight: 48, padding: '0 20px', fontSize: 17, fontWeight: 600, color: '#fff', background: 'var(--color-teal)', border: 0, borderRadius: 10, cursor: 'pointer', opacity: busy || !text.trim() ? 0.6 : 1 }}>Send</button>
          </form>
        </div>
      )}
    </>
  )
}
