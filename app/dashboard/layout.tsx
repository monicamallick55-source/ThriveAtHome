import { requireAuth } from '@/lib/auth'
import { getFamilyMemberByAuthId } from '@/lib/data/family'
import { getUnreadCount } from '@/lib/data/member-messages'
import { DashNavClient } from '@/components/dashboard/DashNavClient'
import HelpDock from '@/components/shared/HelpDock'
import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/admin'
import { getOrHealPlan } from '@/lib/billing/syncSubscription'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const user = await requireAuth()
  const { data: fm } = await getFamilyMemberByAuthId(user.id)
  const memberId = fm?.member_id ?? null

  // Pay-first: people who signed up for themselves need an active plan.
  // Staff, volunteers, org/agency members and invited family are not gated.
  if (fm?.relationship === 'self') {
    const db = createAdminClient() as any
    const { data: sub, error: subErr } = await db
      .from('member_subscriptions').select('status').eq('auth_user_id', user.id).maybeSingle()
    if (!subErr) {
      let active = !!sub && ['active', 'trialing'].includes(sub.status)
      // Paid but the webhook has not recorded it yet? Repair from Stripe before sending them to pricing.
      if (!active && (await getOrHealPlan(user.id))) active = true
      if (!active) {
        const { data: mem } = memberId
          ? await db.from('members').select('corporate_account_id, stripe_subscription_id').eq('id', memberId).maybeSingle()
          : { data: null }
        if (!mem?.corporate_account_id && !mem?.stripe_subscription_id) {
          if ((await cookies()).get('tah_invite')) redirect('/api/family/invite/claim')
          redirect('/signup/plan')
        }
      }
    }
  }
  const { count: unreadMessages } = memberId
    ? await getUnreadCount(memberId)
    : { count: 0 }
  const seniorName = fm
    ? fm.full_name?.split(' ')[0] || 'Member'
    : 'Member'

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--color-bg, #fafaf8)' }}>
      <DashNavClient seniorName={seniorName} unreadMessages={unreadMessages} />
      <main style={{ paddingBottom: '80px' }}>{children}</main>
      <HelpDock />
    </div>
  )
}