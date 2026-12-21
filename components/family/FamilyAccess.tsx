'use client'
import { useCallback, useEffect, useState } from 'react'

type Data = {
  isOwner: boolean; plan?: string; limit?: number; used?: number
  members?: { id: string; name: string; email: string | null }[]
  invites?: { id: string; email: string; token: string }[]
}

export function FamilyAccess() {
  const [data, setData] = useState<Data | null>(null)
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [link, setLink] = useState<string | null>(null)

  const load = useCallback(async () => {
    const r = await fetch('/api/family/invite', { credentials: 'include' })
    if (r.ok) setData(await r.json())
  }, [])
  useEffect(() => { load().catch(() => {}) }, [load])

  if (!data || !data.isOwner) return null
  const full = data.limit != null && (data.used ?? 0) >= data.limit

  async function send() {
    setBusy(true); setMsg(null); setLink(null)
    const r = await fetch('/api/family/invite', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ email }) })
    const j = await r.json().catch(() => ({}))
    setBusy(false)
    if (!r.ok) { setMsg({ ok: false, text: j.error || 'Could not send the invite.' }); return }
    setEmail(''); setLink(j.link)
    setMsg({ ok: true, text: j.emailSent ? 'Invitation emailed.' : 'We could not send the email, so please share the link below yourself.' })
    load()
  }
  async function revoke(id: string) {
    await fetch(`/api/family/invite?id=${encodeURIComponent(id)}`, { method: 'DELETE', credentials: 'include' })
    load()
  }
  async function copy(text: string) { try { await navigator.clipboard.writeText(text); setMsg({ ok: true, text: 'Link copied.' }) } catch { setMsg({ ok: false, text: 'Select the link and copy it.' }) } }

  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const input: React.CSSProperties = { flex: 1, minWidth: 200, minHeight: 48, padding: '0 14px', fontSize: 17, border: '1.5px solid var(--color-warm-grey)', borderRadius: 10, fontFamily: 'var(--font-body)' }

  return (
    <div style={{ backgroundColor: 'white', borderRadius: 'var(--radius-xl)', border: '1px solid var(--color-warm-grey)', boxShadow: 'var(--shadow-card)', padding: 28 }}>
      <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 500, color: 'var(--color-navy)', margin: '0 0 6px' }}>Family access</h2>
      <p style={{ fontFamily: 'var(--font-body)', fontSize: 17, color: 'var(--color-text-secondary)', margin: '0 0 16px' }}>
        {data.used} family member{data.used === 1 ? '' : 's'} added. Family you invite join free, with no limit.
      </p>
      {full ? (
        <p style={{ fontSize: 17, color: 'var(--color-text-secondary)' }}>
          All seats are in use.{(data.limit ?? 0) < 8 && <> <a href="/dashboard#upgrade" style={{ color: 'var(--color-teal)', fontWeight: 600 }}>Upgrade to Complete for 8 seats</a>.</>}
        </p>
      ) : (
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Family member's email" style={input} aria-label="Family member's email" />
          <button onClick={send} disabled={busy || !email.trim()} style={{ minHeight: 48, padding: '0 24px', fontSize: 17, fontWeight: 600, color: '#fff', background: 'var(--color-navy)', border: 0, borderRadius: 10, cursor: 'pointer', opacity: busy || !email.trim() ? 0.6 : 1 }}>
            {busy ? 'Sending…' : 'Send invite'}
          </button>
        </div>
      )}
      {msg && <p role="status" style={{ marginTop: 12, fontSize: 16, color: msg.ok ? 'var(--color-navy)' : '#8A1C12' }}>{msg.text}</p>}
      {link && (
        <p style={{ fontSize: 15, wordBreak: 'break-all', background: 'var(--color-teal-muted)', padding: 12, borderRadius: 10 }}>
          {link} <button onClick={() => copy(link)} style={{ marginLeft: 8, fontWeight: 600, color: 'var(--color-teal)', background: 'none', border: 0, cursor: 'pointer' }}>Copy</button>
        </p>
      )}
      {(data.members?.length ?? 0) > 0 && (
        <div style={{ marginTop: 16 }}>
          <h3 style={{ fontSize: 17, margin: '0 0 6px', color: 'var(--color-navy)' }}>Family members</h3>
          {data.members!.map((m) => <p key={m.id} style={{ margin: '4px 0', fontSize: 17 }}>{m.name}{m.email ? <span style={{ color: 'var(--color-text-muted)' }}> · {m.email}</span> : null}</p>)}
        </div>
      )}
      {(data.invites?.length ?? 0) > 0 && (
        <div style={{ marginTop: 16 }}>
          <h3 style={{ fontSize: 17, margin: '0 0 6px', color: 'var(--color-navy)' }}>Waiting to join</h3>
          {data.invites!.map((i) => (
            <p key={i.id} style={{ margin: '6px 0', fontSize: 17, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
              <span>{i.email}</span>
              <button onClick={() => copy(`${origin}/family-invite/${i.token}`)} style={{ fontWeight: 600, color: 'var(--color-teal)', background: 'none', border: 0, cursor: 'pointer' }}>Copy link</button>
              <button onClick={() => revoke(i.id)} style={{ fontWeight: 600, color: '#8A1C12', background: 'none', border: 0, cursor: 'pointer' }}>Cancel</button>
            </p>
          ))}
        </div>
      )}
    </div>
  )
}
