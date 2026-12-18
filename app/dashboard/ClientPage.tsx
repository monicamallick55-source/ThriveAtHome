// Member dashboard home (rendered by app/dashboard/page.tsx)
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireAuth } from '@/lib/auth'
import { getFamilyMemberByAuthId } from '@/lib/data/family'
import { createAdminClient } from '@/lib/supabase/admin'
import { UpgradePlanCard } from '@/components/dashboard/UpgradePlanCard'
import RecommendedForYou from '@/components/dashboard/RecommendedForYou'
import BuddySection from '@/app/dashboard/_components/BuddySection'
import { getOrAssignNavigator } from '@/lib/navigator/assignment'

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
  const cols = 'id, full_name, preferred_name, plan_tier, aria_call_opted_in, check_in_frequency, has_active_buddy, date_of_birth'

  let { data: member } = await db.from('members').select(cols).eq('supabase_auth_id', user.id).maybeSingle()
  const { data: fm } = await getFamilyMemberByAuthId(user.id)
  if (!member && fm?.member_id) {
    const r = await db.from('members').select(cols).eq('id', fm.member_id).maybeSingle()
    member = r.data
  }
  const memberId: string | null = member?.id ?? fm?.member_id ?? null
  const careNav = memberId ? await getOrAssignNavigator(memberId) : null

  const { data: sub } = await db.from('member_subscriptions').select('plan_tier').eq('auth_user_id', user.id).maybeSingle()
  const planTier: string = sub?.plan_tier ?? member?.plan_tier ?? 'basics'
  const isComplete = planTier === 'complete' || planTier === 'premier'

  const rawName: string = member?.preferred_name || member?.full_name || fm?.full_name || ''
  const name = rawName.trim().split(' ')[0] || 'friend'
  const ariaOn = !!member?.aria_call_opted_in
  const hour = new Date().toLocaleString('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/Los_Angeles' })
  const h = parseInt(hour, 10)
  const greeting = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'

  const tiles = [
    { href: '/dashboard/services', emoji: '🛎️', label: 'Request Services', ok: isComplete },
    { href: '/dashboard/buddy', emoji: '🤝', label: 'My Buddy', ok: isComplete },
    { href: '/dashboard/family', emoji: '👨‍👩‍👧', label: 'Family', ok: true },
    { href: '/dashboard/home-safety', emoji: '🏠', label: 'Home Safety', ok: true },
    { href: '/dashboard/calls', emoji: '📋', label: 'Call History', ok: true },
    { href: '/dashboard/documents', emoji: '📄', label: 'Documents', ok: true },
  ]

  const card: React.CSSProperties = { background: '#fff', border: '1.5px solid var(--color-warm-grey)', borderRadius: 16, padding: 20, marginBottom: 16 }
  const h2: React.CSSProperties = { fontFamily: 'var(--font-display)', fontSize: 24, color: 'var(--color-navy)', margin: '0 0 8px' }
  const label: React.CSSProperties = { fontSize: 14, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--color-teal)', margin: '0 0 10px' }
  const p: React.CSSProperties = { fontSize: 17, color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: '0 0 12px' }
  const link: React.CSSProperties = { fontSize: 17, fontWeight: 600, color: 'var(--color-teal)', textDecoration: 'none' }
  const bigBtn: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 56, padding: '0 20px', borderRadius: 14, fontSize: 18, fontWeight: 700, textDecoration: 'none' }

  return (
    <div style={{ maxWidth: 760, margin: '0 auto', padding: '28px 16px 140px', fontFamily: 'var(--font-body)' }}>
      <div style={{ marginBottom: 20 }}>
        <p style={{ ...p, margin: '0 0 2px', fontSize: 18 }}>{greeting},</p>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 40, color: 'var(--color-navy)', margin: '0 0 8px' }}>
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

      <div style={{ background: 'var(--color-navy)', borderRadius: 20, padding: 22, marginBottom: 24 }}>
        <h2 style={{ ...h2, color: '#fff', fontSize: 28 }}>What do you need today?</h2>
        <p style={{ ...p, color: '#DCE6F2' }}>A ride, an appointment, a friendly voice. Ask us and we will take care of it.</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
          <Link href={isComplete ? '/dashboard/services' : '#upgrade'} style={{ ...bigBtn, background: '#fff', color: 'var(--color-navy)' }}>🛎️ Request a service</Link>
          <a href="tel:+16507609680" style={{ ...bigBtn, background: 'var(--color-teal)', color: '#fff' }}>📞 (650) 760-9680</a>
        </div>
        <p style={{ ...p, color: '#DCE6F2', margin: '12px 0 0', fontSize: 15 }}>Or tap the Help button to chat with Quinn.</p>
      </div>

      <h2 style={label}>Quick access</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12, marginBottom: 28 }}>
        {tiles.map((t) => (
          <Link key={t.label} href={t.ok ? t.href : '#upgrade'}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 104, padding: 12, borderRadius: 14, textDecoration: 'none', background: t.ok ? 'var(--color-teal-muted)' : 'var(--color-warm-white)', border: '1.5px solid var(--color-warm-grey)', opacity: t.ok ? 1 : 0.75 }}>
            <span style={{ fontSize: 28 }}>{t.emoji}</span>
            <span style={{ fontSize: 16, fontWeight: 600, color: 'var(--color-navy)', textAlign: 'center' }}>{t.label}</span>
            {!t.ok && <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Complete plan</span>}
          </Link>
        ))}
      </div>

      <div style={{ marginBottom: 28 }}>
        <RecommendedForYou dateOfBirth={member?.date_of_birth ?? null} limit={4} />
      </div>

      {careNav && isComplete && (
        <div style={card}>
          <h2 style={h2}>🧭 Your care navigator</h2>
          <p style={p}>{careNav.full_name.split(' ')[0]} is your care navigator, here for requests, coordination, and anything you need.</p>
          <a href="tel:+16507609680" style={link}>Call the care team: (650) 760-9680</a>
        </div>
      )}

      {memberId && isComplete && (
        <div style={{ marginBottom: 16 }}>
          <BuddySection memberId={memberId} memberName={name} planTier={planTier} hasActiveBuddy={member?.has_active_buddy ?? false} />
        </div>
      )}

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

      <div style={card}>
        <h2 style={h2}>👨‍👩‍👧 Family portal</h2>
        <p style={p}>
          {isComplete
            ? 'Up to 8 family members can follow along through the family portal, free.'
            : 'Up to 3 family members can follow along, free. Upgrade to Complete for 8 seats.'}
        </p>
        <Link href="/dashboard/family" style={link}>Manage family access →</Link>
      </div>

      <div style={{ textAlign: 'center', marginTop: 8 }}>
        <Link href="/dashboard/more" style={{ ...link, fontSize: 18 }}>See everything: profile, dates, documents, plan and more →</Link>
      </div>
    </div>
  )
}
