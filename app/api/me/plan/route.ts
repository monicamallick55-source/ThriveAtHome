import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getOrHealPlan } from '@/lib/billing/syncSubscription'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ plan: null }, { status: 401 })
  // Reads the subscription row; if it is missing, repairs it from Stripe first.
  const active = await getOrHealPlan(user.id)
  return NextResponse.json({ plan: active ? active.plan : null })
}
