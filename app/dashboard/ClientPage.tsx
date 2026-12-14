// Member dashboard home (rendered by app/dashboard/page.tsx)
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireAuth } from '@/lib/auth'
import { getFamilyMemberByAuthId } from '@/lib/data/family'
import { createAdminClient } from '@/lib/supabase/admin'
import { UpgradePlanCard } from '@/components/dashboard/UpgradePlanCard'
import BuddySection from '@/app/dashboard/_components/BuddySection'

export const metadata = { title: 'My Dashboard | ThriveAtHome' }

const FREQ: Record<string, string> = {
  daily: 'every morning',
  every_other_day: 'every other day',
  weekly: 'once a week',
}

export default async function DashboardPage() {
  const user = await requireAuth().catch(() => null)
  if (!user) redirect('/login')

  const db = createAdminClient() as any
  const cols = 'id, full_name, preferred_name, plan_tier, aria_call_opted_in, check_in_frequency, has_active_buddy'

  let { data: member } = await db.from('members').select(cols).eq('supabase_auth_id', user.id).maybeSingle()
  const { data: fm } = await getFamilyMemberByAuthId(user.id)
  if (!member && fm?.member_id) {
    const r = await db.from('members').select(cols).eq('id', fm.member_id).maybeSingle()
    member = r.data
  }
  const memberId: string | null = member?.id ?? fm?.member_id ?? null

  const { data: sub } = await db.from('member_subscriptions').select('plan_tier').eq('auth_user_id', user.id).maybeSingle()
  const planTier: string = sub?.plan_tier ?? member?.plan_tier ?? 'basics'
  const isComplete = planTier === 'complete' || planTier === 'premier'

  const rawName: string = member?.preferred_name || member?.full_name || fm?.full_name || ''
  const name = rawName.trim().split(' ')[0] || 'friend'
  const ariaOn = !!member?.aria_call_opted_in

  const tiles = [
    { href: '/dashboard/explore', emoji: '🧭', label: 'Explore', ok: true },
    { href: '/dashboard/messages', emoji: '✉️', label: 'Messages', ok: true },
    { href: '/dashboard/communities', emoji: '🌍', label: 'Community', ok: true },
    { href: '/dashboard/home-safety', emoji: '🏠', label: 'Home Safety', ok: true },
    { href: '/dashboard/profile', emoji: '👤', label: 'My Profile', ok: true },
    { href: '/member-portal#services', emoji: '🛎️', label: 'Request Services', ok: isComplete },
  ]

  const card: React.CSSProperties = { background: '#fff', border: '1.5px solid var(--color-warm-grey)', borderRadius: 16, padding: 20, marginBottom: 16 }
  const h2: React.CSSProperties = { fontFamily: 'var(--font-display)', fontSize: 24, color: 'var(--color-navy)', margin: '0 0 8px' }
  const p: React.CSSProperties = { fontSize: 17, color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: '0 0 12px' }
  const link: React.CSSProperties = { fontSize: 17, fontWeight: 600, color: 'var(--color-teal)', textDecoration: 'none' }

  return (
    <div style={{ maxWidth: 760, margin: '0 auto', padding: '28px 16px', fontFamily: 'var(--font-body)' }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 40, color: 'var(--color-navy)', margin: '0 0 6px' }}>
          Hello, <span data-testid="member-name">{name}</span>
        </h1>
        <span data-testid="plan-badge" style={{ display: 'inline-block', fontSize: 14, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', background: 'var(--color-teal-muted)', color: 'var(--color-teal)', padding: '4px 12px', borderRadius: 20 }}>
          {isComplete ? 'Complete' : 'Basic'} plan
        </span>
      </div>

      {!isComplete && (
        <div id="upgrade" style={{ marginBottom: 20 }}>
          <UpgradePlanCard currentPlan="basics" memberName={name} />
        </div>
      )}

      <h2 style={{ ...h2, fontSize: 20, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Quick access</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12, marginBottom: 24 }}>
        {tiles.map((t) => (
          <Link key={t.label} href={t.ok ? t.href : '#upgrade'}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 104, padding: 12, borderRadius: 14, textDecoration: 'none', background: t.ok ? 'var(--color-teal-muted)' : 'var(--color-warm-white)', border: '1.5px solid var(--color-warm-grey)', opacity: t.ok ? 1 : 0.75 }}>
            <span style={{ fontSize: 28 }}>{t.emoji}</span>
            <span style={{ fontSize: 16, fontWeight: 600, color: 'var(--color-navy)', textAlign: 'center' }}>{t.label}</span>
            {!t.ok && <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Complete plan</span>}
          </Link>
        ))}
      </div>

      <div style={card}>
        <h2 style={h2}>📞 Aria check-in calls</h2>
        {ariaOn ? (
          <p style={p}>
            Aria, our AI companion, will call you {FREQ[member?.check_in_frequency as string] ?? 'for a friendly check-in'}.
            You can change this any time in your profile.
          </p>
        ) : (
          <p style={p}>Aria calls are turned off. Aria is our AI companion for friendly check-in calls. It is your choice, and you can turn it on any time.</p>
        )}
        <Link href="/dashboard/profile" style={link}>{ariaOn ? 'Change call settings →' : 'Turn on Aria calls →'}</Link>
      </div>

      {memberId && isComplete && (
        <div style={{ marginBottom: 16 }}>
          <BuddySection memberId={memberId} memberName={name} planTier={planTier} hasActiveBuddy={member?.has_active_buddy ?? false} />
        </div>
      )}

      <div style={card}>
        <h2 style={h2}>👨‍👩‍👧 Family portal</h2>
        <p style={p}>
          {isComplete
            ? 'Up to 8 family members can follow along through the family portal, free.'
            : 'Up to 3 family members can follow along, free. Upgrade to Complete for 8 seats.'}
        </p>
        <Link href="/dashboard/family" style={link}>Manage family access →</Link>
      </div>

      <div style={{ ...card, background: 'var(--color-teal-muted)', borderColor: 'var(--color-teal-light)' }}>
        <h2 style={h2}>Need help?</h2>
        <p style={p}>Call us any time, or use the Quinn button in the corner to talk with our assistant.</p>
        <a href="tel:+16507609680" style={{ ...link, fontSize: 22 }}>(650) 760-9680</a>
      </div>
    </div>
  )
}
