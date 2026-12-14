// Retell tool: create_service_request.
// Uses autoScheduler to decide auto-confirm vs navigator review.
// Args: { service_type, description, preferred_date?, urgency? }
// Members: a service_bookings row plus a navigator task so a human follows up (alerts has no
// 'service_request' type). Non-member callers get a navigator task with their number and role.
import { toolAdmin, resolveToolCaller, createToolTask, str, type ToolArgs, type ToolContext, type ToolOutcome } from './types'
import { classify, buildTaskDescription, type ServiceType } from '@/lib/agents/autoScheduler'

export async function run(args: ToolArgs, ctx: ToolContext): Promise<ToolOutcome> {
  const caller = await resolveToolCaller(args, ctx)
  const memberId = caller.memberId
  const serviceType = str(args.service_type)
  const subtype = str(args.subtype) ?? undefined
  const description = str(args.description)
  const preferredDate = str(args.preferred_date)
  const urgency = (str(args.urgency) ?? 'routine') as 'routine' | 'urgent'

  if (!serviceType || !description) {
    return { status: 400, body: { error: 'service_type and description are required' } }
  }

  // ── Non-member caller — always create task ───────────────────────────────
  if (!memberId) {
    const { ok } = await createToolTask(caller, {
      taskType: 'service_request',
      heading: `Service request (${serviceType}${preferredDate ? `, wanted ${preferredDate}` : ''}) from a call`,
      message: description,
      priority: urgency === 'urgent' ? 'high' : 'medium',
      callId: ctx.callId,
    })
    if (!ok) return { status: 500, body: { error: 'Failed to create service request' } }
    return { status: 200, body: { success: true, result: `Thank you. I've passed your ${serviceType} request to our care team and someone will follow up with you.` } }
  }

  const admin = toolAdmin()
  const { data: member, error: memberErr } = await admin
    .from('members')
    .select('id, full_name, preferred_name, plan_tier, supabase_auth_id')
    .eq('id', memberId)
    .maybeSingle()

  if (memberErr || !member) return { status: 404, body: { error: 'Member not found' } }

  // Requesting services is a Complete-plan feature.
  const authId = (member as any).supabase_auth_id
  const { data: subRow } = authId
    ? await (admin as any).from('member_subscriptions').select('plan_tier').eq('auth_user_id', authId).maybeSingle()
    : { data: null }
  const plan = String((subRow as any)?.plan_tier ?? (member as any).plan_tier ?? 'basics').toLowerCase()
  if (plan !== 'complete' && plan !== 'premier') {
    return {
      status: 200,
      body: {
        success: false,
        result: "Requesting services is part of the Complete plan. I can tell you how to upgrade, or point you to local resources on your dashboard. Is there anything else I can help with?",
      },
    }
  }

  // Check if this is the member's first booking of this type
  const { count: existingCount } = await admin
    .from('service_bookings')
    .select('id', { count: 'exact', head: true })
    .eq('member_id', memberId)
    .eq('service_type', serviceType) as any as { count: number | null }

  const isFirstBooking = (existingCount ?? 0) === 0

  // ── Auto-schedule decision ────────────────────────────────────────────────
  const decision = classify({
    serviceType:   serviceType as ServiceType,
    subtype,
    urgency,
    isRecurring:   false,
    hasMatchedId:  false,   // voice calls don't pre-match a companion
    isFirstBooking,
    voiceSource:   true,
  })

  const parsed = preferredDate ? new Date(preferredDate) : null
  const requestedFor = parsed && !isNaN(parsed.getTime()) ? parsed.toISOString() : null

  const { data: booking, error: bookingErr } = await admin
    .from('service_bookings')
    .insert({
      member_id: memberId,
      service_type: serviceType,
      booking_details: { description, urgency, subtype: subtype ?? null, preferred_date: preferredDate ?? null, source: 'voice_call' },
      requested_for: requestedFor,
      status: 'requested',
      notes: `Requested during a call. Urgency: ${urgency}. ${description}. Auto-route: ${decision.route} — ${decision.reason}`,
    })
    .select('id')
    .maybeSingle()

  if (bookingErr || !booking) {
    console.error('[Retell Tool] service-request insert error:', bookingErr)
    return { status: 500, body: { error: 'Failed to create service request' } }
  }

  // ── If review needed, create navigator task ───────────────────────────────
  { // a person always follows up; nothing is confirmed automatically
    await createToolTask(caller, {
      taskType: 'service_request',
      heading: buildTaskDescription(
        { serviceType: serviceType as ServiceType, subtype, urgency, voiceSource: true },
        decision,
        booking.id,
        (member as any).preferred_name ?? (member as any).full_name ?? 'Member'
      ),
      message: description,
      priority: decision.priority ?? 'medium',
      callId: ctx.callId,
    })
  }

  // ── Response to Retell ────────────────────────────────────────────────────
  const memberResponse = `I've sent your ${serviceType.replace(/_/g, ' ')} request to your care team. Someone will confirm the details with you. Is there anything else I can help you with today?`

  return {
    status: 200,
    body: {
      success: true,
      booking_id: booking.id,
      auto_confirmed: false,
      result: memberResponse,
    },
  }
}
