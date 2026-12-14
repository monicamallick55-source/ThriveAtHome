'use client'
import Link from 'next/link'
import QuinnWidget from '@/components/shared/QuinnWidget'
import QuinnChat from '@/components/shared/QuinnChat'

const pill = {
  fontFamily: 'var(--font-body)', fontSize: 14, fontWeight: 600, padding: '10px 16px', borderRadius: 999,
  textDecoration: 'none', boxShadow: '0 2px 8px rgba(0,0,0,0.15)', whiteSpace: 'nowrap',
} as const

export default function HelpDock() {
  return (
    <div style={{
      position: 'fixed', right: 16, bottom: 'calc(16px + env(safe-area-inset-bottom, 0px))', zIndex: 40,
      display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8,
    }}>
      <a href="tel:+16507609680" style={{ ...pill, background: '#fff', color: 'var(--color-navy)', border: '1.5px solid var(--color-navy)' }}>
        📞 Call us (650) 760-9680
      </a>
      <Link href="/dashboard/support" style={{ ...pill, background: 'var(--color-navy)', color: '#fff' }}>
        Get Support
      </Link>
      <QuinnChat />
      <QuinnWidget variant="teal" label="Talk to Quinn" compact />
    </div>
  )
}
