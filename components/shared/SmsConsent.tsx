'use client'
import { useEffect, useState } from 'react'

export default function SmsConsent() {
  const [loading, setLoading] = useState(true)
  const [checked, setChecked] = useState(false)
  const [phone, setPhone] = useState('')
  const [saved, setSaved] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    fetch('/api/sms-consent').then(r => r.json()).then(d => {
      setSaved(Boolean(d.optedIn)); setChecked(Boolean(d.optedIn)); setPhone(d.phone ?? '')
    }).catch(() => {}).finally(() => setLoading(false))
  }, [])

  async function save() {
    setBusy(true); setMsg(null)
    try {
      const r = await fetch('/api/sms-consent', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ opt_in: checked, phone }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) { setMsg({ ok: false, text: d.error || 'Could not save. Please try again.' }); return }
      setSaved(checked)
      setMsg({ ok: true, text: checked ? 'Saved. Text messages are on.' : 'Saved. Text messages are off.' })
    } finally { setBusy(false) }
  }

  if (loading) return <p style={{ color: '#6b7280' }}>Loading…</p>

  return (
    <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 20 }}>
      <label style={{ display: 'block', fontSize: 15, fontWeight: 600, color: '#1B3A6B', marginBottom: 6 }} htmlFor="sms-phone">Mobile number for texts</label>
      <input id="sms-phone" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)}
        placeholder="(650) 555-0123" style={{ width: '100%', boxSizing: 'border-box', fontSize: 18, padding: '12px 14px', border: '1px solid #d1d5db', borderRadius: 10, marginBottom: 16 }} />
      <label style={{ display: 'flex', gap: 12, alignItems: 'flex-start', fontSize: 15, lineHeight: 1.5, color: '#374151', cursor: 'pointer' }}>
        <input type="checkbox" checked={checked} onChange={e => setChecked(e.target.checked)} style={{ width: 24, height: 24, marginTop: 2, flexShrink: 0 }} />
        <span>
          I agree to receive text messages from ThriveAtHome about reminders, safety alerts and family updates.
          Message frequency varies. Message and data rates may apply. Reply STOP to cancel and HELP for help.
          Consent is not a condition of any purchase. See our <a href="/terms" style={{ color: '#1A7A6A' }}>Terms</a>,{' '}
          <a href="/privacy" style={{ color: '#1A7A6A' }}>Privacy Policy</a> and <a href="/sms" style={{ color: '#1A7A6A' }}>text message program details</a>.
        </span>
      </label>
      <button onClick={save} disabled={busy} style={{ marginTop: 18, background: '#1B3A6B', color: '#fff', border: 0, borderRadius: 10, padding: '12px 22px', fontSize: 16, fontWeight: 600, cursor: busy ? 'default' : 'pointer', opacity: busy ? 0.7 : 1 }}>
        {busy ? 'Saving…' : 'Save'}
      </button>
      {msg && <p role="status" style={{ marginTop: 12, color: msg.ok ? '#1A7A6A' : '#b91c1c', fontWeight: 600 }}>{msg.text}</p>}
      {saved !== null && !msg && <p style={{ marginTop: 12, color: '#6b7280', fontSize: 14 }}>Text messages are currently {saved ? 'on' : 'off'}.</p>}
    </div>
  )
}
