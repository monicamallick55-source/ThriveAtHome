import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { InviteActions } from '@/components/family/InviteActions'

export const metadata = { title: 'Family invitation — ThriveAtHome' }

const ERRORS: Record<string, string> = {
  email: 'You are signed in with a different email address than the one this invite was sent to. Sign out and use the invited address.',
  full: 'This family has no free seats left. Ask them to make room or upgrade.',
  used: 'This invitation has already been used or was cancelled.',
  role: 'This account type cannot join a family. Please use a different email address.',
  failed: 'Something went wrong joining. Please try again.',
}

export default async function FamilyInvitePage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ error?: string }> }) {
  const { token } = await params
  const { error } = await searchParams
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const db = createAdminClient() as any
  const { data: inv } = await db.from('family_invites').select('owner_auth_user_id, status').eq('token', token).maybeSingle()
  let who = 'Someone'
  if (inv) {
    const { data: m } = await db.from('members').select('preferred_name, full_name').eq('supabase_auth_id', inv.owner_auth_user_id).maybeSingle()
    who = (m?.preferred_name || m?.full_name || 'Someone').split(' ')[0]
  }
  const valid = !!inv && inv.status === 'pending'

  return (
    <main style={{ maxWidth: 560, margin: '0 auto', padding: '56px 16px', fontFamily: 'var(--font-body)', textAlign: 'center' }}>
      <p style={{ fontFamily: 'var(--font-display)', fontSize: 28, color: 'var(--color-navy)', margin: '0 0 24px' }}>
        Thrive<span style={{ color: 'var(--color-teal)' }}>At</span>Home
      </p>
      {valid ? (
        <>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 36, color: 'var(--color-navy)', margin: '0 0 12px' }}>{who} invited you</h1>
          <p style={{ fontSize: 18, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
            Follow along and stay connected with {who} on ThriveAtHome. Joining is free for family. Use the email address this invitation was sent to.
          </p>
          {error && <p role="alert" style={{ background: '#FDECEA', color: '#8A1C12', padding: '12px 16px', borderRadius: 10, fontSize: 16 }}>{ERRORS[error] ?? ERRORS.failed}</p>}
          <InviteActions token={token} signedIn={!!user} who={who} />
        </>
      ) : (
        <>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 32, color: 'var(--color-navy)' }}>This invitation is no longer available</h1>
          <p style={{ fontSize: 18, color: 'var(--color-text-secondary)' }}>It may have been used or cancelled. Ask {who === 'Someone' ? 'your family member' : who} to send a new one.</p>
        </>
      )}
    </main>
  )
}
