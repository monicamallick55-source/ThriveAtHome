import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

// Invited family members join free: send them to claim their invite instead of the plan page.
export default async function PlanLayout({ children }: { children: React.ReactNode }) {
  const token = (await cookies()).get('tah_invite')?.value
  if (token) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (user) redirect('/api/family/invite/claim')
  }
  return <>{children}</>
}
