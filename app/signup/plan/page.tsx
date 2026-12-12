'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createBrowserClient } from '@supabase/ssr'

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
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" style={{ flex: '0 0 24px', marginTop: 2 }}>
      <circle cx="12" cy="12" r="12" fill="var(--color-teal-muted, #E8F5F4)" />
      <path d="M7 12.5l3.4 3.4L17 8.6" fill="none" stroke="var(--color-teal, #1A7A6A)" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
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

  async function signOut() {
    const sb = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
    await sb.auth.signOut()
    window.location.href = '/'
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-cream, #FAFAF5)', color: 'var(--color-text-primary, #1A1814)' }}>
      <header style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        padding: '20px max(20px, env(safe-area-inset-right)) 20px max(20px, env(safe-area-inset-left))',
        borderBottom: '1px solid var(--color-warm-grey, #E8E6DF)', background: '#fff',
      }}>
        <Link href="/" aria-label="ThriveAtHome home" style={{
          fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 600, textDecoration: 'none',
          color: 'var(--color-navy, #1B3A6B)', letterSpacing: '-0.5px',
        }}>
          Thrive<span style={{ color: 'var(--color-teal, #1A7A6A)' }}>At</span>Home
        </Link>
        <button type="button" onClick={signOut} style={{
          background: 'none', border: 'none', cursor: 'pointer', fontSize: 16,
          color: 'var(--color-text-secondary, #4A4640)', textDecoration: 'underline',
        }}>Sign out</button>
      </header>

      <main style={{ maxWidth: 980, margin: '0 auto', padding: '48px 20px 64px' }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-4xl, 42px)', color: 'var(--color-navy, #1B3A6B)', textAlign: 'center', margin: '0 0 10px', fontWeight: 600 }}>
          Choose your plan
        </h1>
        <p style={{ textAlign: 'center', fontSize: 'var(--text-lg, 20px)', color: 'var(--color-text-secondary, #4A4640)', margin: 0 }}>
          Family members you invite join free. Cancel any time.
        </p>
        {cancelled && (
          <p style={{ textAlign: 'center', color: 'var(--color-concern-text, #8B5E0A)', fontSize: 17, marginTop: 16 }}>
            Payment was not completed. You can pick a plan again below.
          </p>
        )}

        <div role="group" aria-label="Billing period" style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 10, margin: '28px 0 32px' }}>
          {(['monthly', 'annual'] as const).map(b => (
            <button key={b} onClick={() => setBilling(b)} aria-pressed={billing === b} style={{
              padding: '12px 26px', fontSize: 18, borderRadius: 'var(--radius-full, 9999px)', cursor: 'pointer',
              border: '2px solid var(--color-navy, #1B3A6B)',
              background: billing === b ? 'var(--color-navy, #1B3A6B)' : '#fff',
              color: billing === b ? '#fff' : 'var(--color-navy, #1B3A6B)',
            }}>{b === 'monthly' ? 'Monthly' : 'Annual (save 10%)'}</button>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 28, alignItems: 'stretch' }}>
          {PLANS.map(p => (
            <section key={p.key} style={{
              display: 'flex', flexDirection: 'column', background: '#fff',
              border: '1px solid var(--color-warm-grey, #E8E6DF)', borderRadius: 'var(--radius-lg, 16px)',
              padding: '32px 30px', boxShadow: 'var(--shadow-card, 0 2px 8px rgba(26,24,20,0.07))',
            }}>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 32, margin: 0, color: 'var(--color-navy, #1B3A6B)', fontWeight: 600 }}>{p.name}</h2>
              <div style={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: 8, margin: '14px 0 12px' }}>
                <span style={{ fontSize: 46, fontWeight: 700, lineHeight: 1, color: 'var(--color-text-primary, #1A1814)' }}>${billing === 'monthly' ? p.monthly : p.annual}</span>
                <span style={{ fontSize: 18, color: 'var(--color-text-secondary, #4A4640)' }}>
                  {billing === 'monthly' ? 'per month' : `per year (save $${p.monthly * 12 - p.annual})`}
                </span>
              </div>
              <p style={{ fontSize: 18, color: 'var(--color-text-secondary, #4A4640)', lineHeight: 1.5, margin: '0 0 20px', minHeight: '3em' }}>{p.tagline}</p>
              <div style={{ height: 1, background: 'var(--color-warm-grey, #E8E6DF)', marginBottom: 20 }} />
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 14, flex: 1 }}>
                {p.features.map(f => (
                  <li key={f} style={{ display: 'flex', gap: 12, fontSize: 18, lineHeight: 1.45 }}>
                    <Check /><span>{f}</span>
                  </li>
                ))}
              </ul>
              <button onClick={() => choose(p.key)} disabled={!!busy} style={{
                marginTop: 30, width: '100%', minHeight: 'var(--spacing-touch, 56px)', padding: '16px', fontSize: 20, fontWeight: 700,
                borderRadius: 'var(--radius-md, 10px)', border: 'none', background: 'var(--color-navy, #1B3A6B)', color: '#fff',
                cursor: busy ? 'wait' : 'pointer', opacity: busy && busy !== p.key ? 0.5 : 1,
              }}>{busy === p.key ? 'Opening secure checkout…' : `Continue with ${p.name}`}</button>
            </section>
          ))}
        </div>

        {error && <p role="alert" style={{ color: 'var(--color-urgent-text, #9B2D1A)', textAlign: 'center', fontSize: 18, marginTop: 24 }}>{error}</p>}
        <p style={{ textAlign: 'center', fontSize: 16, color: 'var(--color-text-muted, #5E5852)', marginTop: 32 }}>
          Questions? Call (650) 760-9680.
        </p>
      </main>
    </div>
  )
}
