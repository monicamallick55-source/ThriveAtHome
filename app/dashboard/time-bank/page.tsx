export const dynamic = 'force-dynamic'
// app/dashboard/time-bank/page.tsx
// Member-facing time-bank credits page

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import TimeBankCredits from '@/components/time-bank/TimeBankCredits'

export default async function TimeBankPage() {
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

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Time-Bank Credits</h1>
        <p className="text-gray-500 mt-1">
          Credits earned when family members volunteer for other seniors in our community.
          Redeem them for care services.
        </p>
      </div>

      <TimeBankCredits />

      <div className="mt-8 rounded-xl border border-[#C9D6E8] bg-[#E9EEF6] p-5">
        <h2 className="text-sm font-semibold text-[#122848] mb-2">How it works</h2>
        <ul className="space-y-1.5 text-sm text-[#122848]">
          <li className="flex gap-2">
            <span className="text-[#6F8BB5]">1.</span>
            A family member volunteers to help another senior (grocery run, companionship call, etc.)
          </li>
          <li className="flex gap-2">
            <span className="text-[#6F8BB5]">2.</span>
            Staff records the session — 1 credit is added per hour served
          </li>
          <li className="flex gap-2">
            <span className="text-[#6F8BB5]">3.</span>
            Credits accumulate on your account and can be redeemed for services
          </li>
        </ul>
      </div>
    </div>
  )
}
