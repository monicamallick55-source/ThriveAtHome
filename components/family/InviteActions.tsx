'use client'
import { useEffect } from 'react'
import Link from 'next/link'

const btn: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: 56, padding: '0 28px', fontSize: 18, fontWeight: 600, borderRadius: 12, textDecoration: 'none', cursor: 'pointer', border: 0 }

export function InviteActions({ token, signedIn, who }: { token: string; signedIn: boolean; who: string }) {
  useEffect(() => {
    try { document.cookie = `tah_invite=${token}; path=/; max-age=604800; SameSite=Lax` } catch {}
  }, [token])
  if (signedIn) {
    return (
      <div style={{ marginTop: 24 }}>
        <button style={{ ...btn, background: 'var(--color-navy)', color: '#fff' }}
          onClick={() => { document.cookie = `tah_invite=${token}; path=/; max-age=604800; SameSite=Lax`; window.location.href = '/api/family/invite/claim' }}>
          Join {who}&apos;s family
        </button>
      </div>
    )
  }
  return (
    <div style={{ marginTop: 24, display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
      <Link href="/signup" style={{ ...btn, background: 'var(--color-navy)', color: '#fff' }}>Create my account</Link>
      <Link href="/login" style={{ ...btn, background: '#fff', color: 'var(--color-navy)', border: '1.5px solid var(--color-navy)' }}>I already have an account</Link>
    </div>
  )
}
