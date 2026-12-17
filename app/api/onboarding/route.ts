// Onboarding API — creates member row and links it to the signed-in family_members row.
// Auth is required. Duplicate submissions are rejected (member_id already set).
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

interface OnboardingBody {
  full_name?: string
  preferred_name?: string
  date_of_birth?: string
  phone_number?: string
  emergency_contact_1_name?: string
  emergency_contact_1_phone?: string
  emergency_contact_1_rel?: string
  address?: string
  lives_alone?: boolean | null
  health_conditions?: string
  medications?: string
  preferred_language?: string
  preferred_call_time?: string
  aria_call_opt_in?: '' | 'daily' | 'less_often' | 'no'
  check_in_frequency?: 'daily' | 'every_other_day' | 'weekly'
  topics_enjoy?: string
  topics_avoid?: string
  doctor_name?: string
  doctor_phone?: string
  buddy_match_topics?: string
  buddy_match_era?: string
  buddy_call_length_preference?: string
  buddy_intro_note?: string
  grief_welcome_path?: string
  grief_loss_type?: string
}

export async function POST(req: NextRequest) {
  // 1. Verify authentication
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'You must be signed in to complete onboarding.' }, { status: 401 })
  }

  // 2. Parse body
  let body: OnboardingBody
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  }

  // 3. Validate required fields
  const { full_name, preferred_name, date_of_birth, phone_number } = body
  if (!full_name?.trim() || !preferred_name?.trim() || !date_of_birth?.trim() || !phone_number?.trim()) {
    return NextResponse.json(
      { error: 'Full name, preferred name, date of birth, and phone number are required.' },
      { status: 400 }
    )
  }

  const admin = createAdminClient()

  // 4. Check for duplicate submission
  const { data: fm, error: fmError } = await admin
    .from('family_members')
    .select('id, member_id, relationship')
    .eq('supabase_auth_id', user.id)
    .maybeSingle()

  if (fmError) {
    console.error('[api/onboarding] family_members lookup failed:', fmError)
    return NextResponse.json({ error: 'Unable to complete onboarding. Please try again.' }, { status: 500 })
  }

  if (!fm) {
    return NextResponse.json({ error: 'Account not found. Please sign up again.' }, { status: 404 })
  }

  if (fm.member_id) {
    return NextResponse.json({ error: 'Profile already created. Visit your dashboard.' }, { status: 409 })
  }

  // A senior who signed up for themselves (family_members.relationship === 'self')
  // is linked directly to the members row too, so they can log in as the member
  // and land on the member self-service portal.
  const isSelfEnrolment = fm.relationship === 'self'

  // 5. Insert member row (plan_tier defaults to 'basics' in the database)
  const topicsEnjoyArray = body.topics_enjoy
    ? body.topics_enjoy.split(',').map((t: any) => t.trim()).filter(Boolean)
    : []

  const buddyMatchTopicsArray = body.buddy_match_topics
    ? body.buddy_match_topics.split(',').map((t: any) => t.trim()).filter(Boolean)
    : []

  // Aria's daily calls are opt-in. Only 'daily' or 'less_often' turn them on.
  const ariaOptedIn = body.aria_call_opt_in === 'daily' || body.aria_call_opt_in === 'less_often'
  const ariaFrequency: 'daily' | 'every_other_day' | 'weekly' =
    body.aria_call_opt_in === 'daily'
      ? 'daily'
      : body.grief_welcome_path === 'true'
        ? 'daily'
        : (body.check_in_frequency || 'daily')

  const { data: member, error: memberError } = await (admin.from as any)('members')
    .insert({
      full_name: full_name.trim(),
      preferred_name: preferred_name.trim(),
      date_of_birth,
      phone_number: phone_number.trim(),
      supabase_auth_id: isSelfEnrolment ? user.id : null,
      emergency_contact_1_name: body.emergency_contact_1_name?.trim() || null,
      emergency_contact_1_phone: body.emergency_contact_1_phone?.trim() || null,
      emergency_contact_1_rel: body.emergency_contact_1_rel?.trim() || null,
      address: body.address?.trim() || null,
      lives_alone: body.lives_alone ?? null,
      health_conditions: body.health_conditions?.trim() || null,
      medications: body.medications?.trim() || null,
      preferred_language: body.preferred_language?.trim() || 'english',
      preferred_call_time: body.preferred_call_time?.trim() || null,
      aria_call_opted_in: ariaOptedIn,
      check_in_frequency: ariaFrequency,
      checkin_preference: body.aria_call_opt_in === 'no' ? 'buddy' : 'aria',
      call_frequency_preference: ariaFrequency,
      topics_enjoy: topicsEnjoyArray,
      topics_avoid: body.topics_avoid?.trim() || null,
      doctor_name: body.doctor_name?.trim() || null,
      doctor_phone: body.doctor_phone?.trim() || null,
      buddy_match_topics: buddyMatchTopicsArray,
      buddy_match_era: body.buddy_match_era?.trim() || null,
      buddy_call_length_preference: body.buddy_call_length_preference?.trim() || null,
      buddy_intro_note: body.buddy_intro_note?.trim() || null,
      grief_welcome_path: body.grief_welcome_path === 'true',
      grief_enrolled_at: body.grief_welcome_path === 'true' ? new Date().toISOString() : null,
      grief_loss_type: body.grief_welcome_path === 'true' ? (body.grief_loss_type?.trim() || null) : null,
      plan_tier: 'basics',
      status: 'active',
    })
    .select('id, preferred_name')
    .maybeSingle()

  if (memberError || !member) {
    console.error('[api/onboarding] members insert failed:', memberError)
    return NextResponse.json({ error: 'Could not save profile. Please try again.' }, { status: 500 })
  }

  // 6. Link family_members.member_id to the new member
  const { error: linkError } = await admin
    .from('family_members')
    .update({ member_id: member.id })
    .eq('id', fm.id)

  if (linkError) {
    console.error('[api/onboarding] member_id link failed:', linkError)
    return NextResponse.json(
      { error: 'Profile saved but linking failed. Contact support.' },
      { status: 500 }
    )
  }

  // Keep members.plan_tier in step with what was actually paid for.
  try {
    const { getOrHealPlan } = await import('@/lib/billing/syncSubscription')
    const paid = await getOrHealPlan(user.id)
    if (paid) await (admin as any).from('members').update({ plan_tier: paid.plan }).eq('id', member.id)
  } catch (planErr) {
    console.error('[api/onboarding] plan sync failed:', planErr)
  }

  // 7. Auto-join age-group circle based on date_of_birth
  if (date_of_birth) {
    try {
      const dob = new Date(date_of_birth)
      const today = new Date()
      const age = today.getFullYear() - dob.getFullYear() - (
        today.getMonth() < dob.getMonth() ||
        (today.getMonth() === dob.getMonth() && today.getDate() < dob.getDate()) ? 1 : 0
      )
      // Call the DB helper function to find the right circle
      const { data: circleRow, error: circleErr } = await (admin as any).rpc('age_group_circle_id', { member_age: age }) as {
        data: string | null; error: unknown
      }
      if (!circleErr && circleRow) {
        const { error: circleJoinErr } = await (admin as any).from('circle_memberships').insert({
          member_id: member.id,
          circle_id: circleRow,
          joined_via: 'onboarding_auto',
        })
        if (circleJoinErr) {
          console.error('[api/onboarding] age-group circle_memberships insert failed:', circleJoinErr)
        }
      }
    } catch (ageErr) {
      console.error('[api/onboarding] age-group circle auto-join failed:', ageErr)
    }
  }

  // 8. Agency-branded welcome email stub — if registering family member is linked to an agency
  const { data: fmWithAgency } = await admin
    .from('family_members')
    .select('agency_id')
    .eq('id', fm.id)
    .maybeSingle()

  if (fmWithAgency?.agency_id) {
    const { data: brandCfg } = await (admin as any)
      .from('brand_configs')
      .select('agency_display_name, primary_color')
      .eq('agency_id', fmWithAgency.agency_id)
      .maybeSingle() as { data: { agency_display_name?: string; primary_color?: string } | null }
    const agencyName = brandCfg?.agency_display_name ?? 'your agency'
    console.log(`[STUB][Email] Agency-branded welcome sent to ${member.preferred_name}: "Welcome from ${agencyName}, Powered by ThriveAtHome."`)
  }

  // 8. Grief Welcome Path — create navigator tasks + stub notifications.
  // Pet loss routes to The Companion Circle (a peer space distinct from human bereavement).
  if (body.grief_welcome_path === 'true' && body.grief_loss_type === 'pet') {
    try {
      const { createPetLossSupportRequest, joinPetLossCircle } = await import('@/lib/data/pet-loss')
      await createPetLossSupportRequest(member.id, member.preferred_name, {
        supportType: 'one_to_one',
        petName: String(body.pet_name ?? '').trim() || null,
        message: 'Enrolled via onboarding — recent loss of a beloved pet.',
      })
      const joined = await joinPetLossCircle(member.id, member.preferred_name, String(body.pet_name ?? '').trim() || null)
      if (joined.error) console.error('[api/onboarding] pet circle join failed:', joined.error)
      console.log(`[STUB][Email] Companion Circle invitation sent to ${member.preferred_name}: "We have The Companion Circle — a gentle peer space for people missing a pet. You're welcome any time."`)
    } catch (petErr) {
      console.error('[api/onboarding] pet-loss support request failed:', petErr)
    }
  } else if (body.grief_welcome_path === 'true') {
    const slaDate = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString()
    const week1Date = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    const lossType = body.grief_loss_type?.trim()
    const lossSuffix = lossType ? ` (loss: ${lossType})` : ''
    const { error: griefTaskError } = await (admin as any).from('navigator_tasks').insert([
      {
        member_id: member.id,
        task_type: 'buddy_assignment',
        description: `GRIEF PATH — compassionate buddy assignment needed within 48 hours for ${member.preferred_name}${lossSuffix}`,
        priority: 'critical',
        due_by: slaDate,
      },
      {
        member_id: member.id,
        task_type: 'follow_up',
        description: `Week 1 touchpoint — call ${member.preferred_name} (grief welcome path member)${lossSuffix}`,
        priority: 'high',
        due_by: week1Date,
      },
    ])
    if (griefTaskError) {
      console.error('[api/onboarding] grief navigator_tasks insert failed:', griefTaskError)
    }
    // Stub: grief circle invitation email
    console.log(`[STUB][Email] Grief circle invitation sent to ${member.preferred_name}: "We have a Grief Support Circle that meets weekly — we'd love to invite you."`)
    console.log(`[STUB][Navigator] GRIEF PATH member enrolled: ${member.preferred_name} (${member.id})${lossSuffix} — buddy assignment SLA: 48 hours`)
  }


  // Fire Aria welcome call via Retell
  try {
    const phone = body.phone_number?.trim()
    if (phone && member.id) {
      const { RetellCallProvider } = await import('@/lib/services/RetellCallProvider')
      const provider = new RetellCallProvider()
      await provider.scheduleCall(member.id, phone, {
        agent: 'aria',
        preferredName: member.preferred_name,
        callType: 'onboarding',
        interests: body.topics_enjoy ? body.topics_enjoy.split(',').map((s: string) => s.trim()) : [],
        dynamicVariables: {},
        priorCallSummaries: [],
        preferredLanguage: body.preferred_language ?? 'en',
      })
      console.log(`[api/onboarding] Aria welcome call scheduled for ${member.preferred_name} at ${phone}`)
    }
  } catch (retellErr) {
    console.error('[api/onboarding] Retell call failed (non-fatal):', retellErr)
  }

  return NextResponse.json({ success: true, preferred_name: member.preferred_name })
}
