// app/api/webhooks/stripe-subscriptions/route.ts
// Full Stripe subscription lifecycle handler + welcome email + plan provisioning
// Webhook events handled:
//   checkout.session.completed   → provision member, send welcome email
//   customer.subscription.updated → sync plan/status changes (upgrades, downgrades, renewals)
//   customer.subscription.deleted → mark member inactive
//   invoice.payment_failed        → flag member, notify care team
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import Stripe from 'stripe'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: '2026-04-22.dahlia' as any })

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Map Stripe Price IDs → internal plan names
function priceIdToPlan(priceId: string | null | undefined): 'basics' | 'complete' | null {
  if (!priceId) return null
  const basics = [
    process.env.STRIPE_PRICE_BASICS_MONTHLY,
    process.env.STRIPE_PRICE_BASICS_ANNUAL,
  ]
  const complete = [
    process.env.STRIPE_PRICE_COMPLETE_MONTHLY,
    process.env.STRIPE_PRICE_COMPLETE_ANNUAL,
  ]
  if (basics.includes(priceId)) return 'basics'
  if (complete.includes(priceId)) return 'complete'
  return null
}

async function sendWelcomeEmail(email: string, firstName: string, plan: string) {
  const RESEND_API_KEY = process.env.RESEND_API_KEY
  const RESEND_FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'welcome@thriveathome.app'

  if (!RESEND_API_KEY) {
    console.warn('[welcome-email] RESEND_API_KEY not set — skipping email')
    return
  }

  const planName = plan === 'complete' ? 'Complete' : 'Basic'
  const dashboardUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'https://thriveathome.app'}/dashboard`

  const html = `
    <div style="font-family: Georgia, serif; max-width: 560px; margin: 0 auto; color: #1a1a1a;">
      <div style="background: #1B3A6B; padding: 32px 40px; border-radius: 16px 16px 0 0; text-align: center;">
        <h1 style="color: #fff; font-size: 28px; margin: 0; letter-spacing: -0.5px;">Welcome to ThriveAtHome!</h1>
      </div>
      <div style="background: #FAFAF5; padding: 40px; border-radius: 0 0 16px 16px; border: 1px solid #E8F5F4;">
        <p style="font-size: 17px; margin-top: 0;">Dear ${firstName},</p>
        <p style="font-size: 15px; color: #444; line-height: 1.7;">
          You're now a <strong style="color: #1B3A6B;">${planName}</strong> member — and we're so glad you're here.
          ThriveAtHome is your companion for living confidently, safely, and joyfully at home.
        </p>
        <div style="background: #fff; border-radius: 12px; padding: 24px; margin: 24px 0; border: 1px solid #E8F5F4;">
          <h2 style="font-size: 16px; color: #1B3A6B; margin-top: 0;">What to expect next</h2>
          <ul style="padding-left: 20px; margin: 0; color: #555; font-size: 14px; line-height: 2;">
            <li>Next, set up your profile with Quinn, your AI concierge. It takes a few minutes</li>
            <li>Aria check-in calls start once you choose to turn them on</li>
            <li>Your family portal is ready — invite loved ones to stay connected</li>
          </ul>
        </div>
        <div style="text-align: center; margin-top: 32px;">
          <a href="${dashboardUrl}" style="background: #1B3A6B; color: #fff; text-decoration: none; padding: 14px 36px; border-radius: 10px; font-weight: 700; font-size: 15px; display: inline-block;">
            Go to my dashboard →
          </a>
        </div>
        <p style="font-size: 12px; color: #aaa; text-align: center; margin-top: 32px;">
          Questions? Reply to this email or call <strong>(650) 760-9680</strong>
        </p>
      </div>
    </div>
  `

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'ThriveAtHome <welcome@thriveathome.app>',
        to: [email],
        subject: `Welcome to ThriveAtHome, ${firstName}! 🌿`,
        html,
      }),
    })
    if (!res.ok) {
      const errBody = await res.text()
      console.error('[welcome-email] Resend error:', res.status, errBody)
    } else {
      console.log(`[welcome-email] Sent to ${email}`)
    }
  } catch (err) {
    console.error('[welcome-email] fetch error:', err)
  }
}

function periodEnd(sub: Stripe.Subscription): string | null {
  const t = (sub as any).current_period_end ?? (sub.items.data[0] as any)?.current_period_end
  return t ? new Date(t * 1000).toISOString() : null
}

async function provisionMember(session: Stripe.Checkout.Session) {
  const authUserId = session.metadata?.auth_user_id || session.client_reference_id || null
  if (!authUserId) {
    console.warn('[provision] No auth_user_id on session, cannot link payment:', session.id)
    return
  }

  let plan: 'basics' | 'complete' | null = null
  let status = 'active'
  let currentPeriodEnd: string | null = null
  const stripeSubscriptionId = typeof session.subscription === 'string' ? session.subscription : session.subscription?.id ?? null
  const stripeCustomerId = typeof session.customer === 'string' ? session.customer : session.customer?.id ?? null

  if (stripeSubscriptionId) {
    try {
      const sub = await stripe.subscriptions.retrieve(stripeSubscriptionId)
      plan = priceIdToPlan(sub.items.data[0]?.price?.id)
      status = sub.status
      currentPeriodEnd = periodEnd(sub)
    } catch (err) {
      console.error('[provision] Failed to retrieve subscription:', err)
    }
  }
  if (!plan) plan = (session.metadata?.plan as 'basics' | 'complete') || 'basics'
  const billing = session.metadata?.billing === 'annual' ? 'annual' : 'monthly'
  const email = session.customer_details?.email || session.customer_email || null
  const firstName = (session.customer_details?.name || '').split(' ')[0] || 'Friend'

  const { error: subError } = await supabaseAdmin
    .from('member_subscriptions')
    .upsert(
      {
        auth_user_id: authUserId,
        email,
        plan_tier: plan,
        billing_interval: billing,
        status,
        stripe_customer_id: stripeCustomerId,
        stripe_subscription_id: stripeSubscriptionId,
        current_period_end: currentPeriodEnd,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'auth_user_id' }
    )
  if (subError) {
    console.error('[provision] member_subscriptions upsert error:', subError)
    throw subError
  }

  // If the member record already exists, keep it in step. Otherwise the DB trigger copies this at onboarding.
  await supabaseAdmin
    .from('members')
    .update({ plan_tier: plan, stripe_customer_id: stripeCustomerId, stripe_subscription_id: stripeSubscriptionId })
    .eq('supabase_auth_id', authUserId)

  console.log(`[provision] Subscription recorded: ${authUserId} -> ${plan} (${status})`)
  if (email) await sendWelcomeEmail(email, firstName, plan)
}

async function handleSubscriptionUpdated(sub: Stripe.Subscription) {
  const plan = priceIdToPlan(sub.items.data[0]?.price?.id)
  const stripeCustomerId = typeof sub.customer === 'string' ? sub.customer : sub.customer.id

  const updates: Record<string, unknown> = {
    status: sub.status,
    stripe_subscription_id: sub.id,
    current_period_end: periodEnd(sub),
    updated_at: new Date().toISOString(),
  }
  if (plan) updates.plan_tier = plan

  const { error } = await supabaseAdmin.from('member_subscriptions').update(updates).eq('stripe_customer_id', stripeCustomerId)
  if (error) { console.error('[subscription-updated] DB error:', error); throw error }
  if (plan) await supabaseAdmin.from('members').update({ plan_tier: plan }).eq('stripe_customer_id', stripeCustomerId)
  console.log(`[subscription-updated] ${stripeCustomerId}: plan=${plan}, status=${sub.status}`)
}

async function handleSubscriptionDeleted(sub: Stripe.Subscription) {
  const stripeCustomerId = typeof sub.customer === 'string' ? sub.customer : sub.customer.id
  const { error } = await supabaseAdmin
    .from('member_subscriptions')
    .update({ status: 'canceled', updated_at: new Date().toISOString() })
    .eq('stripe_customer_id', stripeCustomerId)
  if (error) { console.error('[subscription-deleted] DB error:', error); throw error }
  console.log(`[subscription-deleted] Canceled ${stripeCustomerId}`)
}

async function handlePaymentFailed(invoice: Stripe.Invoice) {
  const stripeCustomerId = typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id
  if (!stripeCustomerId) return

  const { error } = await supabaseAdmin
    .from('member_subscriptions')
    .update({ status: 'past_due', updated_at: new Date().toISOString() })
    .eq('stripe_customer_id', stripeCustomerId)
  if (error) { console.error('[payment-failed] DB error:', error); throw error }

  try {
    await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/internal/notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-cron-secret': process.env.CRON_SECRET! },
      body: JSON.stringify({
        type: 'payment_failed',
        subject: `Payment failed - customer ${stripeCustomerId}`,
        body: `Invoice ${invoice.id} failed for Stripe customer ${stripeCustomerId}. Amount: $${((invoice.amount_due ?? 0) / 100).toFixed(2)}.`,
      }),
    })
  } catch {
    // non-critical
  }
}

export async function POST(req: NextRequest) {
  const body = await req.text()
  const sig = req.headers.get('stripe-signature')
  const webhookSecret = process.env.STRIPE_SUBSCRIPTION_WEBHOOK_SECRET

  if (!webhookSecret || !sig) {
    return NextResponse.json({ error: 'Webhook not configured' }, { status: 400 })
  }

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(body, sig, webhookSecret)
  } catch (err) {
    if (err instanceof Error && err.message.includes('parseEventNotification')) {
      // Stripe Ping / v2 event notifications are thin events. We take no action on them,
      // but verify the signature and acknowledge so the destination shows healthy.
      try {
        await (stripe as any).parseEventNotification(body, sig, webhookSecret)
        return NextResponse.json({ received: true })
      } catch (thinErr) {
        console.error('[stripe-subscriptions webhook] Invalid signature (event notification):', thinErr)
        return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
      }
    }
    console.error('[stripe-subscriptions webhook] Invalid signature:', err)
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  console.log(`[stripe-subscriptions webhook] Event: ${event.type}`)

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session
        if (session.mode === 'subscription') {
          await provisionMember(session)
        }
        break
      }
      case 'customer.subscription.updated': {
        await handleSubscriptionUpdated(event.data.object as Stripe.Subscription)
        break
      }
      case 'customer.subscription.deleted': {
        await handleSubscriptionDeleted(event.data.object as Stripe.Subscription)
        break
      }
      case 'invoice.payment_failed': {
        await handlePaymentFailed(event.data.object as Stripe.Invoice)
        break
      }
      default:
        // Silently acknowledge unhandled events
        break
    }
  } catch (err) {
    console.error(`[stripe-subscriptions webhook] Handler error for ${event.type}:`, err)
    return NextResponse.json({ error: 'Handler error' }, { status: 500 })
  }

  return NextResponse.json({ received: true })
}
