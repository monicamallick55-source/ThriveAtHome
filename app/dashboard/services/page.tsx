export const dynamic = 'force-dynamic'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireAuth } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
export const metadata = { title: 'Services — ThriveAtHome' }

const CATEGORY_MAP: Record<string, string> = {
  transport: '/dashboard/services/transport', rides: '/dashboard/services/transport',
  health: '/dashboard/services/health', appointments: '/dashboard/services/health',
  home: '/dashboard/services/home', 'home-safety': '/dashboard/services/home',
  meals: '/dashboard/services/meals', tech: '/dashboard/services/tech-help',
  'tech-help': '/dashboard/services/tech-help', companionship: '/dashboard/services/companionship',
  travel: '/dashboard/services/travel', legal: '/dashboard/services/legal-financial',
  'legal-financial': '/dashboard/services/legal-financial', 'skill-exchange': '/dashboard/skill-exchange',
}

const CARDS = [
  { href: '/dashboard/services/transport', icon: '🚗', title: 'Rides', text: 'Rides to appointments, errands and outings' },
  { href: '/dashboard/services/health', icon: '🩺', title: 'Health appointments', text: 'Help scheduling and getting to care' },
  { href: '/dashboard/services/meals', icon: '🍲', title: 'Meals', text: 'Groceries and meal help' },
  { href: '/dashboard/services/home', icon: '🏡', title: 'Home help', text: 'Repairs, cleaning and home safety' },
  { href: '/dashboard/services/tech-help', icon: '📱', title: 'Tech help', text: 'Phones, tablets and video calls' },
  { href: '/dashboard/services/companionship', icon: '💬', title: 'Companionship', text: 'Visits and friendly calls' },
  { href: '/dashboard/services/travel', icon: '✈️', title: 'Travel', text: 'Trip planning and support' },
  { href: '/dashboard/services/legal-financial', icon: '📑', title: 'Legal and financial', text: 'Trusted, vetted help' },
  { href: '/dashboard/skill-exchange', icon: '🤝', title: 'Skill exchange', text: 'Share what you know, learn something new' },
]

export default async function ServicesPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { category } = await searchParams
  const target = category ? CATEGORY_MAP[category.toLowerCase()] : undefined
  if (target) redirect(target)

  const user = await requireAuth()
  const admin = createAdminClient()
  let bookings: any[] = []
  const { data: fm } = await admin.from('family_members').select('member_id').eq('supabase_auth_id', user.id).not('member_id', 'is', null).limit(1).maybeSingle()
  if (fm?.member_id) {
    const { data } = await admin.from('service_bookings')
      .select('id, service_type, status, notes, scheduled_at, created_at')
      .eq('member_id', fm.member_id).order('created_at', { ascending: false }).limit(25)
    bookings = data ?? []
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <Link href="/dashboard" className="text-sm text-[#1B3A6B] hover:underline mb-4 inline-block">← Back to Home</Link>
      <h1 className="text-2xl font-bold text-[#1B3A6B] mb-1">Services</h1>
      <p className="text-gray-600 mb-6">Choose what you need. Your care team will take it from there.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-10">
        {CARDS.map(c => (
          <Link key={c.href} href={c.href} className="bg-white rounded-2xl border border-gray-100 p-4 flex gap-3 items-start hover:border-[#1A7A6A]">
            <span className="text-2xl" aria-hidden="true">{c.icon}</span>
            <span><span className="block font-semibold text-[#1B3A6B]">{c.title}</span><span className="block text-sm text-gray-600">{c.text}</span></span>
          </Link>
        ))}
      </div>
      <h2 className="text-xl font-bold text-[#1B3A6B] mb-3">My requests</h2>
      <div data-testid="service-list" className="space-y-3">
        {bookings.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-6 text-center"><p className="text-gray-500">No requests yet. Pick a service above to get started.</p></div>
        ) : bookings.map((b: any) => (
          <div key={b.id} className="bg-white rounded-xl border border-gray-100 p-4 flex justify-between items-start gap-3">
            <div>
              <p className="font-semibold capitalize">{String(b.service_type ?? '').replace(/_/g, ' ')}</p>
              {b.scheduled_at && <p className="text-sm text-gray-600">{new Date(b.scheduled_at).toLocaleString()}</p>}
              {b.notes && <p className="text-sm text-gray-600 mt-1">{b.notes}</p>}
            </div>
            <span className="text-xs px-2 py-1 rounded-full font-medium bg-[#E8F5F4] text-[#13665A] capitalize">{String(b.status ?? '').replace(/_/g, ' ')}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
