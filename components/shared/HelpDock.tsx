'use client'
import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import QuinnWidget from '@/components/shared/QuinnWidget'
import QuinnChat from '@/components/shared/QuinnChat'

const pill = {
  fontFamily: 'var(--font-body)', fontSize: 14, fontWeight: 600, padding: '10px 16px', borderRadius: 999,
  textDecoration: 'none', boxShadow: '0 2px 8px rgba(0,0,0,0.15)', whiteSpace: 'nowrap',
} as const

export default function HelpDock() {
  const [open, setOpen] = useState(false)
  const path = usePathname() ?? ''
  // On dashboard pages, sit above the bottom navigation bar.
  const bottom = path.startsWith('/dashboard')
    ? 'calc(88px + env(safe-area-inset-bottom, 0px))'
    : 'calc(16px + env(safe-area-inset-bottom, 0px))'

  return (
    <div style={{
      position: 'fixed', right: 16, bottom, zIndex: 40,
      display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8,
    }}>
      {/* Kept mounted (just hidden) so an open Quinn chat is not lost when the menu closes. */}
      <div style={{ display: open ? 'flex' : 'none', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
        <a href="tel:+16507609680" style={{ ...pill, background: '#fff', color: 'var(--color-navy)', border: '1.5px solid var(--color-navy)' }}>
          📞 Call us (650) 760-9680
        </a>
        <Link href="/dashboard/support" style={{ ...pill, background: 'var(--color-navy)', color: '#fff' }}>
          Get Support
        </Link>
        <QuinnChat />
        <QuinnWidget variant="teal" label="Talk to Quinn" compact />
      </div>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        style={{ ...pill, background: 'var(--color-teal)', color: '#fff', border: 'none', cursor: 'pointer' }}
      >
        {open ? '✕ Close' : '💬 Help'}
      </button>
    </div>
  )
}
