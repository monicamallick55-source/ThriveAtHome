export const dynamic = 'force-dynamic'
import Link from 'next/link'
import { requireAuth } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import RecommendedForYou from '@/components/dashboard/RecommendedForYou'
import SignOutButton from '@/components/dashboard/SignOutButton'
export const metadata = { title: 'More — ThriveAtHome' }

const GROUPS = [
  { title: 'Me', items: [
    { href: '/dashboard/profile', icon: '👤', label: 'My profile' },
    { href: '/dashboard/life-story', icon: '📖', label: 'Life story' },
    { href: '/dashboard/important-dates', icon: '📅', label: 'Important dates' },
    { href: '/dashboard/documents', icon: '📎', label: 'Documents' },
    { href: '/member-portal', icon: '🔔', label: 'Notifications and privacy' },
    { href: '/dashboard/text-messages', icon: '💬', label: 'Text messages' },
  ] },
  { title: 'Help and services', items: [
    { href: '/dashboard/services', icon: '🛎️', label: 'Services and my requests' },
    { href: '/dashboard/buddy', icon: '🤝', label: 'My buddy' },
    { href: '/dashboard/find-local-help', icon: '🔍', label: 'Find local help' },
    { href: '/dashboard/medicare-help', icon: '💊', label: 'Medicare help' },
    { href: '/dashboard/pet-loss-support', icon: '🐾', label: 'Companion circle' },
  ] },
  { title: 'Community and family', items: [
    { href: '/dashboard/communities', icon: '👥', label: 'Community' },
    { href: '/dashboard/family', icon: '🏠', label: 'Family' },
    { href: '/dashboard/messages', icon: '✉️', label: 'Messages' },
  ] },
  { title: 'My plan', items: [
    { href: '/dashboard/plan', icon: '⭐', label: 'My plan' },
    { href: '/dashboard/billing', icon: '💳', label: 'Billing' },
  ] },
]

export default async function MorePage() {
  const user = await requireAuth()
  const admin = createAdminClient()
  let dob: string | null = null
  const { data: fm } = await admin.from('family_members').select('member_id').eq('supabase_auth_id', user.id).not('member_id', 'is', null).limit(1).maybeSingle()
  if (fm?.member_id) {
    const { data: m } = await admin.from('members').select('date_of_birth').eq('id', fm.member_id).maybeSingle()
    dob = (m as any)?.date_of_birth ?? null
  }
  return (
    <div className="max-w-3xl mx-auto px-4 py-8 pb-28">
      <h1 className="text-2xl font-bold text-[#1B3A6B] mb-6">More</h1>
      {GROUPS.map(g => (
        <section key={g.title} className="mb-6">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[#1A7A6A] mb-2">{g.title}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {g.items.map(i => (
              <Link key={i.href + i.label} href={i.href} className="bg-white rounded-xl border border-gray-100 p-4 flex items-center gap-3 text-[#1B3A6B] font-medium hover:border-[#1A7A6A]">
                <span className="text-xl" aria-hidden="true">{i.icon}</span>{i.label}
              </Link>
            ))}
          </div>
        </section>
      ))}
      <div className="mt-8">
        <RecommendedForYou dateOfBirth={dob} />
      </div>
      <SignOutButton />
    </div>
  )
}
