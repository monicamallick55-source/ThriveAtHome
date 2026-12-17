// lib/billing/syncSubscription.ts
// Self-repair for pay-first signups. If a paying member has no member_subscriptions row
// (webhook late, misconfigured or failed), look their subscription up in Stripe by the
// auth_user_id that checkout stamped on it, and record it. Safe to call repeatedly.
import Stripe from 'stripe'
import { createAdminClient } from '@/lib/supabase/admin'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function priceIdToPlan(priceId: string | null | undefined): 'basics' | 'complete' | null {
  if (!priceId) return null
  const basics = [
    process.env.STRIPE_PRICE_BASICS_MONTHLY,
    process.env.STRIPE_PRICE_BASICS_ANNUAL,
    process.env.STRIPE_PRICE_ID_BASIC_MONTHLY,
    process.env.STRIPE_PRICE_ID_BASIC_ANNUAL,
  ].filter(Boolean)
  const complete = [
    process.env.STRIPE_PRICE_COMPLETE_MONTHLY,
    process.env.STRIPE_PRICE_COMPLETE_ANNUAL,
    process.env.STRIPE_PRICE_ID_COMPLETE_MONTHLY,
    process.env.STRIPE_PRICE_ID_COMPLETE_ANNUAL,
  ].filter(Boolean)
  if (basics.includes(priceId)) return 'basics'
  if (complete.includes(priceId)) return 'complete'
  return null
}

export interface ActivePlan {
  plan: string
  status: string
}

/** Returns the member's active plan, repairing the row from Stripe if it is missing. */
export async function getOrHealPlan(authUserId: string): Promise<ActivePlan | null> {
  const db = createAdminClient() as any
  const { data: row } = await db
    .from('member_subscriptions')
    .select('plan_tier, status')
    .eq('auth_user_id', authUserId)
    .maybeSingle()
  if (row && ['active', 'trialing'].includes(row.status)) {
    return { plan: String(row.plan_tier), status: String(row.status) }
  }
  return healFromStripe(authUserId)
}

async function healFromStripe(authUserId: string): Promise<ActivePlan | null> {
  if (!UUID.test(authUserId) || !process.env.STRIPE_SECRET_KEY) return null
  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2026-04-22.dahlia' as any })
    const found = await stripe.subscriptions.search({
      query: `metadata['auth_user_id']:'${authUserId}'`,
      limit: 10,
    })
    const sub = found.data
      .filter((s) => ['active', 'trialing'].includes(s.status))
      .sort((a, b) => b.created - a.created)[0]
    if (!sub) return null

    const price = sub.items.data[0]?.price
    const metaPlan = String((sub.metadata as any)?.plan ?? '')
    const plan = priceIdToPlan(price?.id) ?? (metaPlan === 'basics' || metaPlan === 'complete' ? metaPlan : null)
    if (!plan) {
      console.error('[syncSubscription] Could not map Stripe price to a plan:', price?.id)
      return null
    }
    const interval =
      (sub.metadata as any)?.billing === 'annual' || price?.recurring?.interval === 'year' ? 'annual' : 'monthly'
    const customerId = typeof sub.customer === 'string' ? sub.customer : (sub.customer as any).id
    const t = (sub as any).current_period_end ?? (sub.items.data[0] as any)?.current_period_end
    const periodEnd = t ? new Date(t * 1000).toISOString() : null

    const db = createAdminClient() as any
    const { error } = await db.from('member_subscriptions').upsert(
      {
        auth_user_id: authUserId,
        plan_tier: plan,
        billing_interval: interval,
        status: sub.status,
        stripe_customer_id: customerId,
        stripe_subscription_id: sub.id,
        current_period_end: periodEnd,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'auth_user_id' }
    )
    if (error) {
      console.error('[syncSubscription] upsert failed:', error)
      return null
    }
    await db
      .from('members')
      .update({ plan_tier: plan, stripe_customer_id: customerId, stripe_subscription_id: sub.id })
      .eq('supabase_auth_id', authUserId)
    console.log(`[syncSubscription] Repaired subscription for ${authUserId}: ${plan} (${sub.status})`)
    return { plan, status: sub.status }
  } catch (err) {
    console.error('[syncSubscription] Stripe lookup failed:', err)
    return null
  }
}
