export const dynamic = 'force-dynamic'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'

import { NationalResources } from './NationalResources'
export const metadata = { title: 'Find Local Help | ThriveAtHome' }

export default async function FindLocalHelpPage() {
  let user = null
  try {
    const supabase = await Promise.race([
      createClient(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 5000)) as any
    ])
    const { data } = await supabase.auth.getUser()
    user = data.user
  } catch {}
  if (!user) redirect('/login')

  const g6Services = [
    {
      label: 'Home Safety Program',
      icon: '🏠',
      desc: 'Home safety help: inspection, grab bars, smoke alarms and earthquake prep, arranged through our local partners.',
      href: '/dashboard/home-safety',
      cta: 'Start the checklist',
      color: 'border-[#2A9D8F] bg-[#E8F5F4]',
    },
    {
      label: 'Home Sharing',
      icon: '🤝',
      desc: 'Rent out a spare room or find affordable housing through vetted local programs like HIP Housing.',
      href: '/dashboard/home-sharing',
      cta: 'Explore home sharing',
      color: 'border-[#6F8BB5] bg-[#E9EEF6]',
    },
    {
      label: 'Encore Careers',
      icon: '💼',
      desc: 'Volunteer leadership, part-time paid work, SCSEP paid training, or start something new.',
      href: '/dashboard/encore-careers',
      cta: 'Find opportunities',
      color: 'border-[#1A7A6A] bg-[#E8F5F4]',
    },
    {
      label: 'Community Campaigns',
      icon: '💛',
      desc: 'Ask the ThriveAtHome community for help with a specific need — equipment, repairs, groceries.',
      href: '/dashboard/campaigns',
      cta: 'See campaigns',
      color: 'border-yellow-300 bg-yellow-50',
    },
    {
      label: 'Partner Directory',
      icon: '🗂️',
      desc: 'Browse vetted local service providers — home care, meal delivery, transportation, and more.',
      href: '/directory',
      cta: 'Browse directory',
      color: 'border-gray-300 bg-gray-50',
    },
    {
      label: 'Resources by State',
      icon: '🗺️',
      desc: 'Medicaid waivers, Area Agency on Aging, legal aid, and food assistance in your state.',
      href: '/resources/states',
      cta: 'View state resources',
      color: 'border-[#2A9D8F] bg-[#E8F5F4]',
    },
  ]

  g6Services.push({
    label: 'Request a Service',
    icon: '🛎️',
    desc: 'Rides, home help and more, arranged through our vetted partners. Tell us what you need and we will set it up for you to review.',
    href: '/member-portal#services',
    cta: 'Request a service',
    color: 'border-[#2A9D8F] bg-[#E8F5F4]',
  })

  return (
    <main className="max-w-4xl mx-auto px-4 py-10">
      <Link href="/dashboard" className="text-sm text-[#1A7A6A] hover:text-[#13665A] mb-6 inline-block">← Dashboard</Link>
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Find Local Help</h1>
      <p className="text-gray-600 mb-8">Programs and services ThriveAtHome has vetted for you — warm referrals, navigator support, and community help.</p>

      {[
          {
            title: 'Services Marketplace',
            blurb: 'Help from our vetted partners. Services are included with the Complete plan. You can browse them on any plan, and you can call (650) 760-9680 to talk about upgrading.',
            labels: ['Request a Service', 'Home Safety Program', 'Partner Directory'],
          },
          {
            title: 'Resources',
            blurb: 'Free information and programs to help you find what is available near you.',
            labels: ['Home Sharing', 'Encore Careers', 'Community Campaigns', 'Resources by State'],
          },
        ].map(section => (
          <section key={section.title} className="mb-10">
            <h2 className="text-xl font-semibold text-gray-900 mb-1">{section.title}</h2>
            <p className="text-sm text-gray-600 mb-4">{section.blurb}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {g6Services.filter(svc => section.labels.includes(svc.label)).map(svc => (
                <Link
                  key={svc.label}
                  href={svc.href}
                  className={`flex flex-col gap-2 border rounded-xl p-5 hover:shadow-md transition-all ${svc.color}`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">{svc.icon}</span>
                    <span className="font-semibold text-gray-900">{svc.label}</span>
                  </div>
                  <p className="text-sm text-gray-600">{svc.desc}</p>
                  <span className="text-sm font-medium text-[#13665A] mt-auto">{svc.cta} →</span>
                </Link>
              ))}
            </div>
          </section>
        ))}
      <NationalResources />
    </main>
  )
}
