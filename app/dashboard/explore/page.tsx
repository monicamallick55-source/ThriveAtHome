import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'

export const metadata = { title: 'Explore — ThriveAtHome' }

type Tier = 'basics' | 'complete' | 'soon'
type Item = { title: string; desc: string; href: string; tier: Tier }

const GROUPS: { title: string; items: Item[] }[] = [
  { title: 'Stay safe and informed', items: [
    { title: 'Fraud and scam protection', desc: 'Learn the warning signs and what to do if something feels wrong.', href: '/dashboard/fraud-protection', tier: 'basics' },
    { title: 'Benefits finder', desc: 'Find programs and benefits you may qualify for.', href: '/dashboard/benefits-finder', tier: 'basics' },
    { title: 'Medicare help', desc: 'Understand your coverage and options in plain language.', href: '/dashboard/medicare-help', tier: 'basics' },
    { title: 'Legal planning', desc: 'Wills, directives and getting your affairs in order.', href: '/dashboard/legal-planning', tier: 'complete' },
    { title: 'Retirement planning', desc: 'Plan your finances and next chapter.', href: '/dashboard/retirement-planning', tier: 'complete' },
  ] },
  { title: 'Health and mind', items: [
    { title: 'Brain health hub', desc: 'Games and activities to keep your mind sharp.', href: '/dashboard/cognitive', tier: 'basics' },
    { title: 'Fitness hub', desc: 'Gentle exercise made for seniors.', href: '/dashboard/fitness', tier: 'basics' },
    { title: 'Home safety checklist', desc: 'Make your home safer, step by step.', href: '/dashboard/home-safety', tier: 'basics' },
  ] },
  { title: 'Community and connection', items: [
    { title: 'Communities', desc: 'Join groups around your culture and interests.', href: '/dashboard/communities', tier: 'basics' },
    { title: 'Interest groups', desc: 'Meet people who share your hobbies.', href: '/dashboard/groups', tier: 'basics' },
    { title: 'Events', desc: 'Upcoming gatherings and activities.', href: '/dashboard/events', tier: 'basics' },
    { title: 'Messages', desc: 'Write to other members.', href: '/dashboard/messages', tier: 'basics' },
    { title: 'Cultural festivals', desc: 'A calendar of festivals and celebrations.', href: '/dashboard/festivals', tier: 'complete' },
    { title: 'Skill exchange', desc: 'Share what you know and learn something new.', href: '/dashboard/skill-exchange', tier: 'complete' },
    { title: 'Time bank', desc: 'Give an hour, receive an hour.', href: '/dashboard/time-bank', tier: 'complete' },
    { title: 'Volunteer opportunities', desc: 'Find ways to give back.', href: '/dashboard/volunteer-opportunities', tier: 'complete' },
  ] },
  { title: 'Memories and meaning', items: [
    { title: 'Life story and memory book', desc: 'Record your stories for family to keep.', href: '/dashboard/life-story', tier: 'basics' },
    { title: 'Grief circles', desc: 'Gentle support after a loss.', href: '/dashboard/grief-circles', tier: 'complete' },
    { title: 'Community campaigns', desc: 'Raise funds for causes that matter to you.', href: '/dashboard/campaigns', tier: 'complete' },
    { title: 'Gifts and giving', desc: 'Send a gift to someone you love.', href: '/dashboard/gifts', tier: 'complete' },
    { title: 'My transition plan', desc: 'Plan a move or major life change.', href: '/dashboard/transition', tier: 'complete' },
    { title: 'Legacy vault', desc: 'Safe storage for important documents.', href: '#', tier: 'soon' },
    { title: 'Achievements', desc: 'Celebrate your milestones.', href: '#', tier: 'soon' },
  ] },
  { title: 'Help when you need it', items: [
    { title: 'Request a service', desc: 'Rides, home help, meals and more.', href: '/member-portal#services', tier: 'complete' },
    { title: 'Services marketplace and resources', desc: 'Browse trusted local partners and resources.', href: '/dashboard/find-local-help', tier: 'basics' },
  ] },
]

export default async function ExplorePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  let plan: string = 'basics'
  if (user) {
    const { data } = await supabase.from('member_subscriptions').select('plan_tier').eq('auth_user_id', user.id).maybeSingle()
    if ((data as any)?.plan_tier) plan = (data as any).plan_tier
  }
  const isComplete = plan === 'complete' || plan === 'premier'

  const card: React.CSSProperties = { display: 'block', padding: 20, borderRadius: 14, border: '1.5px solid var(--color-warm-grey)', background: '#fff', textDecoration: 'none', minHeight: 96 }

  return (
    <main style={{ maxWidth: 960, margin: '0 auto', padding: '32px 16px 120px', fontFamily: 'var(--font-body)' }}>
      <Link href="/dashboard" style={{ color: 'var(--color-teal)', fontSize: 16 }}>← Back to dashboard</Link>
      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 40, color: 'var(--color-navy)', margin: '12px 0 4px' }}>Explore</h1>
      <p style={{ color: 'var(--color-text-secondary)', fontSize: 17, marginTop: 0 }}>Everything ThriveAtHome offers, in one place.</p>
      {GROUPS.map((g) => (
        <section key={g.title} style={{ margin: '28px 0' }}>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 26, color: 'var(--color-navy)', margin: '0 0 12px' }}>{g.title}</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
            {g.items.map((it) => {
              const locked = it.tier === 'complete' && !isComplete
              const soon = it.tier === 'soon'
              const body = (
                <>
                  <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}>
                    <span style={{ fontSize: 19, fontWeight: 600, color: 'var(--color-navy)' }}>{it.title}</span>
                    {soon && <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Coming soon</span>}
                    {locked && <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-teal)' }}>Complete plan</span>}
                  </span>
                  <span style={{ display: 'block', marginTop: 6, fontSize: 16, color: 'var(--color-text-secondary)', lineHeight: 1.4 }}>{it.desc}</span>
                </>
              )
              if (soon) return <div key={it.title} style={{ ...card, opacity: 0.6 }}>{body}</div>
              if (locked) return <Link key={it.title} href="/dashboard" style={{ ...card, background: 'var(--color-warm-white)' }}>{body}</Link>
              return <Link key={it.title} href={it.href} style={card}>{body}</Link>
            })}
          </div>
        </section>
      ))}
    </main>
  )
}
