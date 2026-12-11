'use client'
import { useEffect, useState } from 'react'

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
    <main style={{ maxWidth: 920, margin: '0 auto', padding: '40px 20px', fontFamily: 'Georgia, serif', color: '#1a1a1a' }}>
      <h1 style={{ fontSize: 34, textAlign: 'center', marginBottom: 8 }}>Choose your plan</h1>
      <p style={{ textAlign: 'center', fontSize: 18, color: '#555', marginTop: 0 }}>
        Family members you invite join free. Cancel any time.
      </p>
      {cancelled && <p style={{ textAlign: 'center', color: '#8a5a00', fontSize: 16 }}>Payment was not completed. You can pick a plan again below.</p>}
      <div style={{ display: 'flex', justifyContent: 'center', gap: 8, margin: '24px 0' }}>
        {(['monthly', 'annual'] as const).map(b => (
          <button key={b} onClick={() => setBilling(b)} style={{
            padding: '10px 22px', fontSize: 17, borderRadius: 999, cursor: 'pointer',
            border: '2px solid #2d6a4f', background: billing === b ? '#2d6a4f' : '#fff', color: billing === b ? '#fff' : '#2d6a4f',
          }}>{b === 'monthly' ? 'Monthly' : 'Annual (save about 10%)'}</button>
        ))}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24 }}>
        {PLANS.map(p => (
          <section key={p.key} style={{ flex: '1 1 340px', border: '2px solid #d4edda', borderRadius: 16, padding: 28, background: '#f7faf7' }}>
            <h2 style={{ fontSize: 26, margin: 0 }}>{p.name}</h2>
            <p style={{ fontSize: 34, margin: '8px 0' }}>
              ${billing === 'monthly' ? p.monthly : p.annual}
              <span style={{ fontSize: 17, color: '#555' }}>{billing === 'monthly' ? ' / month' : ' / year'}</span>
            </p>
            <p style={{ fontSize: 17, color: '#444' }}>{p.tagline}</p>
            <ul style={{ paddingLeft: 22, fontSize: 17, lineHeight: 1.7 }}>
              {p.features.map(f => <li key={f}>{f}</li>)}
            </ul>
            <button onClick={() => choose(p.key)} disabled={!!busy} style={{
              width: '100%', padding: '16px', fontSize: 19, fontWeight: 700, borderRadius: 10, border: 'none',
              background: '#2d6a4f', color: '#fff', cursor: busy ? 'wait' : 'pointer', opacity: busy && busy !== p.key ? 0.5 : 1,
            }}>{busy === p.key ? 'Opening secure checkout…' : `Continue with ${p.name}`}</button>
          </section>
        ))}
      </div>
      {error && <p style={{ color: '#b00020', textAlign: 'center', fontSize: 17, marginTop: 20 }}>{error}</p>}
      <p style={{ textAlign: 'center', fontSize: 15, color: '#666', marginTop: 28 }}>
        Questions? Call (650) 760-9680.
      </p>
    </main>
  )
}
