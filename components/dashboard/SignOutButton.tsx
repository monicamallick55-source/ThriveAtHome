'use client'

import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function SignOutButton() {
  const router = useRouter()

  async function signOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <div className="mt-8">
      <button type="button" onClick={signOut} className="w-full sm:w-auto rounded-xl border-2 border-[#1B3A6B] px-6 py-3 text-base font-semibold text-[#1B3A6B] hover:bg-[#1B3A6B] hover:text-white">
        Sign out
      </button>
    </div>
  )
}
