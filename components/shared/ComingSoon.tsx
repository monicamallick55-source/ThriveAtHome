import Link from 'next/link'

export default function ComingSoon({ title, back, backLabel }: { title: string; back: string; backLabel: string }) {
  return (
    <main style={{ minHeight: '60vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, padding: '48px 16px', textAlign: 'center', fontFamily: 'var(--font-body)' }}>
      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 32, color: 'var(--color-navy)', margin: 0 }}>{title}</h1>
      <p style={{ color: 'var(--color-text-secondary)', maxWidth: 420, margin: 0 }}>This section is being finished and will be available soon.</p>
      <Link href={back} style={{ color: 'var(--color-teal)', fontWeight: 600 }}>{backLabel}</Link>
    </main>
  )
}
