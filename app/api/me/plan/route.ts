import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ plan: null }, { status: 401 })
  const { data } = await supabase
    .from('member_subscriptions')
    .select('plan_tier, status')
    .eq('auth_user_id', user.id)
    .maybeSingle()
  const active = data && ['active', 'trialing'].includes((data as any).status)
  return NextResponse.json({ plan: active ? (data as any).plan_tier : null })
}
