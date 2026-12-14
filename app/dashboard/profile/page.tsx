'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'

type F = { k: string; l: string; t?: 'text' | 'date' | 'tel' | 'area' | 'bool' | 'list'; hint?: string }
const SECTIONS: { title: string; fields: F[] }[] = [
  { title: 'About you', fields: [
    { k: 'full_name', l: 'Full name' }, { k: 'preferred_name', l: 'What should we call you?' },
    { k: 'date_of_birth', l: 'Date of birth', t: 'date' }, { k: 'phone_number', l: 'Phone number', t: 'tel' },
    { k: 'preferred_language', l: 'Preferred language' }, { k: 'address', l: 'Home address' },
    { k: 'zip_code', l: 'ZIP code' }, { k: 'lives_alone', l: 'I live alone', t: 'bool' } ] },
  { title: 'Health', fields: [
    { k: 'health_conditions', l: 'Health conditions', t: 'area' }, { k: 'medications', l: 'Medications', t: 'area' },
    { k: 'mobility_devices', l: 'Mobility devices', t: 'list', hint: 'Separate with commas, e.g. cane, walker' },
    { k: 'doctor_name', l: 'Doctor' }, { k: 'doctor_phone', l: 'Doctor phone', t: 'tel' } ] },
  { title: 'Emergency contacts', fields: [
    { k: 'emergency_contact_1_name', l: 'Contact 1 name' }, { k: 'emergency_contact_1_phone', l: 'Contact 1 phone', t: 'tel' },
    { k: 'emergency_contact_1_rel', l: 'Contact 1 relationship' },
    { k: 'emergency_contact_2_name', l: 'Contact 2 name' }, { k: 'emergency_contact_2_phone', l: 'Contact 2 phone', t: 'tel' },
    { k: 'emergency_contact_2_rel', l: 'Contact 2 relationship' } ] },
  { title: 'Calls and check-ins', fields: [
    { k: 'aria_call_opted_in', l: 'Yes, Aria can call me for friendly check-ins', t: 'bool' },
    { k: 'check_in_frequency', l: 'How often (daily, every_other_day or weekly)' },
    { k: 'preferred_call_time', l: 'Best time to call' }, { k: 'preferred_contact_method', l: 'Preferred contact method' } ] },
  { title: 'Interests', fields: [
    { k: 'topics_enjoy', l: 'Topics you enjoy', t: 'list', hint: 'Separate with commas' },
    { k: 'topics_avoid', l: 'Topics to avoid' }, { k: 'interests', l: 'Other interests', t: 'area' },
    { k: 'faith_preference', l: 'Faith or spiritual preference' } ] },
  { title: 'Privacy and sharing', fields: [
    { k: 'family_can_see_mood', l: 'Family can see my mood', t: 'bool' },
    { k: 'family_can_see_call_summaries', l: 'Family can see call summaries', t: 'bool' },
    { k: 'family_can_see_service_history', l: 'Family can see my service history', t: 'bool' },
    { k: 'family_can_see_alerts', l: 'Family receives alerts', t: 'bool' },
    { k: 'directory_opt_in', l: 'Let other members find and message me', t: 'bool' },
    { k: 'directory_bio', l: 'Short intro for other members', t: 'area' },
    { k: 'celebration_opt_out', l: 'Do not celebrate my birthday', t: 'bool' } ] },
]

const input: React.CSSProperties = { width: '100%', minHeight: 48, padding: '10px 14px', fontSize: 17, border: '1.5px solid var(--color-warm-grey)', borderRadius: 'var(--radius-md, 10px)', background: '#fff', fontFamily: 'var(--font-body)', color: 'var(--color-text-primary)', boxSizing: 'border-box' }

export default function ProfilePage() {
  const [form, setForm] = useState<Record<string, any> | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetch('/api/members/profile').then(async (r) => {
      const j = await r.json()
      if (!r.ok) { setMsg({ ok: false, text: j.error || 'Could not load your profile.' }); return }
      const m = { ...j.member }
      for (const s of SECTIONS) for (const f of s.fields) if (f.t === 'list') m[f.k] = (m[f.k] || []).join(', ')
      setForm(m)
    }).catch(() => setMsg({ ok: false, text: 'Could not load your profile.' }))
  }, [])

  const set = (k: string, v: any) => setForm((p) => ({ ...(p as any), [k]: v }))

  async function save() {
    if (!form) return
    setSaving(true); setMsg(null)
    const body: Record<string, any> = {}
    for (const s of SECTIONS) for (const f of s.fields) {
      const v = form[f.k]
      if (f.t === 'list') body[f.k] = String(v || '').split(',').map((x) => x.trim()).filter(Boolean)
      else if (f.t === 'bool') body[f.k] = !!v
      else body[f.k] = v ?? null
    }
    const r = await fetch('/api/members/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const j = await r.json().catch(() => ({}))
    setSaving(false)
    setMsg(r.ok ? { ok: true, text: 'Saved. Your changes are in.' } : { ok: false, text: j.error || 'Could not save. Please try again.' })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <main style={{ maxWidth: 760, margin: '0 auto', padding: '32px 16px 120px', fontFamily: 'var(--font-body)' }}>
      <Link href="/dashboard" style={{ color: 'var(--color-teal)', fontSize: 16 }}>← Back to dashboard</Link>
      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 40, color: 'var(--color-navy)', margin: '12px 0 4px' }}>My profile</h1>
      <p style={{ color: 'var(--color-text-secondary)', fontSize: 17, marginTop: 0 }}>Keep this up to date so your care team and Quinn can help you well.</p>
      {msg && <p role="status" style={{ padding: '12px 16px', borderRadius: 10, background: msg.ok ? 'var(--color-teal-muted)' : '#FDECEA', color: msg.ok ? 'var(--color-navy)' : '#8A1C12', fontSize: 17 }}>{msg.text}</p>}
      {!form && !msg && <p>Loading…</p>}
      {form && SECTIONS.map((s) => (
        <section key={s.title} style={{ background: 'var(--color-warm-white)', borderRadius: 16, padding: 24, margin: '20px 0' }}>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 26, color: 'var(--color-navy)', margin: '0 0 16px' }}>{s.title}</h2>
          <div style={{ display: 'grid', gap: 16 }}>
            {s.fields.map((f) => f.t === 'bool' ? (
              <label key={f.k} style={{ display: 'flex', gap: 12, alignItems: 'center', fontSize: 17, minHeight: 48 }}>
                <input type="checkbox" checked={!!form[f.k]} onChange={(e) => set(f.k, e.target.checked)} style={{ width: 24, height: 24 }} />
                {f.l}
              </label>
            ) : (
              <label key={f.k} style={{ display: 'grid', gap: 6, fontSize: 16, fontWeight: 600, color: 'var(--color-text-secondary)' }}>
                {f.l}
                {f.t === 'area'
                  ? <textarea rows={3} value={form[f.k] ?? ''} onChange={(e) => set(f.k, e.target.value)} style={input} />
                  : <input type={f.t === 'date' ? 'date' : f.t === 'tel' ? 'tel' : 'text'} value={form[f.k] ?? ''} onChange={(e) => set(f.k, e.target.value)} style={input} />}
                {f.hint && <span style={{ fontWeight: 400, fontSize: 14, color: 'var(--color-text-muted)' }}>{f.hint}</span>}
              </label>
            ))}
          </div>
        </section>
      ))}
      {form && (
        <button onClick={save} disabled={saving} style={{ minHeight: 56, padding: '0 32px', fontSize: 18, fontWeight: 600, color: '#fff', background: 'var(--color-navy)', border: 0, borderRadius: 12, cursor: 'pointer' }}>
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      )}
    </main>
  )
}
