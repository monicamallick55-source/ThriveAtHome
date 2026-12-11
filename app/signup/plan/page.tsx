'use client'
import { useEffect, useState } from 'react'

const GREEN = '#2d6a4f'

const PLANS = [
  {
    key: 'basics', name: 'Basic', monthly: 39, annual: 421,
    tagline: 'Daily connection and peace of mind for you and your family.',
    features: [
      'Aria check-in calls (you choose how often)',
      'Community circles to meet people and join in',
      'Family dashboard and weekly digest',
      'Fraud and scam alerts',
      'Benefits finder',
    ],
  },
  {
    key: 'complete', name: 'Complete', monthly: 79, annual: 853,
    tagline: 'Everything in Basic, plus a buddy and help with services.',
    features: [
      'Everything in Basic',
      'A weekly buddy who calls you',
      'Services marketplace: rides, home help and more, arranged through our partners',
      'Home safety assessment',
      'Priority support',
    ],
  },
]

function Check() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" style={{ flex: '0 0 22px', marginTop: 3 }}>
      <circle cx="11" cy="11" r="11" fill="#d4edda" />
      <path d="M6 11.5l3.2 3.2L16 7.8" fill="none" stroke={GREEN} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export default function ChoosePlanPage() {
  const [billing, setBilling] = useState<'monthly' | 'annual'>('monthly')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [cancelled, setCancelled] = useState(false)

  useEffect(() => {
    const p = new URLSearchParams(window.location.search)
    if (p.get('cancelled')) setCancelled(true)
    if (p.get('billing') === 'annual') setBilling('annual')
  }, [])

  async function choose(plan: string) {
    setBusy(plan); setError(null)
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan, billing }),
      })
      if (res.status === 401) { window.location.href = '/login'; return }
      const data = await res.json().catch(() => ({}))
      if (data.url) { window.location.href = data.url; return }
      setError(data.error || 'Could not start checkout. Please try again.')
    } catch {
      setError('Could not start checkout. Please try again.')
    }
    setBusy(null)
  }

  return (
    <main style={{ maxWidth: 960, margin: '0 auto', padding: '48px 20px 64px', color: '#1a1a1a' }}>
      <h1 style={{ fontSize: 38, textAlign: 'center', margin: '0 0 10px' }}>Choose your plan</h1>
      <p style={{ textAlign: 'center', fontSize: 19, color: '#555', margin: 0 }}>
        Family members you invite join free. Cancel any time.
      </p>
      {cancelled && (
        <p style={{ textAlign: 'center', color: '#8a5a00', fontSize: 17, marginTop: 16 }}>
          Payment was not completed. You can pick a plan again below.
        </p>
      )}

      <div role="group" aria-label="Billing period" style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 10, margin: '28px 0 32px' }}>
        {(['monthly', 'annual'] as const).map(b => (
          <button key={b} onClick={() => setBilling(b)} aria-pressed={billing === b} style={{
            padding: '12px 26px', fontSize: 18, borderRadius: 999, cursor: 'pointer',
            border: `2px solid ${GREEN}`, background: billing === b ? GREEN : '#fff', color: billing === b ? '#fff' : GREEN,
          }}>{b === 'monthly' ? 'Monthly' : 'Annual (save 10%)'}</button>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 28, alignItems: 'stretch' }}>
        {PLANS.map(p => (
          <section key={p.key} style={{
            display: 'flex', flexDirection: 'column', border: '2px solid #d4edda', borderRadius: 18,
            padding: '32px 30px', background: '#fff', boxShadow: '0 2px 10px rgba(45,106,79,0.07)',
          }}>
            <h2 style={{ fontSize: 28, margin: 0 }}>{p.name}</h2>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, margin: '14px 0 12px' }}>
              <span style={{ fontSize: 44, fontWeight: 700, lineHeight: 1 }}>${billing === 'monthly' ? p.monthly : p.annual}</span>
              <span style={{ fontSize: 18, color: '#555' }}>{billing === 'monthly' ? 'per month' : `per year (save $${p.monthly * 12 - p.annual})`}</span>
            </div>
            <p style={{ fontSize: 18, color: '#444', lineHeight: 1.5, margin: '0 0 20px', minHeight: '3em' }}>{p.tagline}</p>
            <div style={{ height: 1, background: '#e3efe7', marginBottom: 20 }} />
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 14, flex: 1 }}>
              {p.features.map(f => (
                <li key={f} style={{ display: 'flex', gap: 12, fontSize: 18, lineHeight: 1.45 }}>
                  <Check /><span>{f}</span>
                </li>
              ))}
            </ul>
            <button onClick={() => choose(p.key)} disabled={!!busy} style={{
              marginTop: 30, width: '100%', padding: '18px', fontSize: 20, fontWeight: 700, borderRadius: 12, border: 'none',
              background: GREEN, color: '#fff', cursor: busy ? 'wait' : 'pointer', opacity: busy && busy !== p.key ? 0.5 : 1,
            }}>{busy === p.key ? 'Opening secure checkout…' : `Continue with ${p.name}`}</button>
          </section>
        ))}
      </div>

      {error && <p role="alert" style={{ color: '#b00020', textAlign: 'center', fontSize: 18, marginTop: 24 }}>{error}</p>}
      <p style={{ textAlign: 'center', fontSize: 16, color: '#666', marginTop: 32 }}>
        Questions? Call (650) 760-9680.
      </p>
    </main>
  )
}
