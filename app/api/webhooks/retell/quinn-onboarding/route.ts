// Retell custom-function endpoint for Quinn's live onboarding.
// Retell posts { name, args, call }. The call is verified with Retell itself,
// and the session comes from the call's own dynamic variables.
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'

export const runtime = 'nodejs'

const ALIASES: Record<string, string> = {
  date_of_birth: 'dob',
  phone_number: 'phone',
  emergency_contact_1_name: 'emergency_contact_name',
  emergency_contact_1_phone: 'emergency_contact_phone',
  health_conditions: 'conditions',
}
const EXTRA_FIELDS = new Set([
  'emergency_contact_1_rel', 'lives_alone', 'preferred_language', 'preferred_call_time',
  'aria_call_opt_in', 'check_in_frequency', 'topics_enjoy', 'topics_avoid',
  'doctor_name', 'doctor_phone',
])
const ALLOWED = new Set([
  'first_name', 'last_name', 'preferred_name', 'phone', 'email', 'dob',
  'address', 'emergency_contact_name', 'emergency_contact_phone',
  'medications', 'conditions', 'name_spelling_confirmed',
])

const SUPPORT_PHONE = '(650) 760-9680'
const MIN_AGE = 60

function ageOf(raw: string): number | null {
  const d = new Date(raw)
  if (isNaN(d.getTime())) return null
  const now = new Date()
  let age = now.getFullYear() - d.getFullYear()
  const m = now.getMonth() - d.getMonth()
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--
  return age
}

async function getQuinnCall(callId: string) {
  const key = process.env.RETELL_API_KEY
  if (!key || !callId) return null
  const res = await fetch(
    `https://api.retellai.com/v2/get-call/${encodeURIComponent(callId)}`,
    { headers: { Authorization: `Bearer ${key}` } }
  )
  if (!res.ok) return null
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const call = (await res.json()) as any
  if (call.agent_id !== process.env.RETELL_QUINN_AGENT_ID) return null
  if (call.call_status === 'ended' || call.call_status === 'error') return null
  return call
}

export async function POST(req: NextRequest) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const body = (await req.json().catch(() => ({}))) as any
  const name = String(body.name ?? '')
  const args = (body.args ?? body.arguments ?? {}) as Record<string, unknown>
  const callId = String(body.call?.call_id ?? body.call_id ?? '')

  const call = await getQuinnCall(callId)
  if (!call) {
    console.error('[quinn-onboarding] call not verified:', callId)
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const sessionId = String(call.retell_llm_dynamic_variables?.session_id ?? '')
  if (!sessionId) {
    return NextResponse.json({ success: false, error: 'No onboarding session for this call' })
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = createAdminClient() as any
  const update = async (patch: Record<string, unknown>) => {
    const { data, error } = await db
      .from('onboarding_sessions').update(patch)
      .eq('session_id', sessionId).select('session_id')
    if (error) console.error('[quinn-onboarding] update failed:', name, error)
    return !error && Array.isArray(data) && data.length > 0
  }

  if (name === 'capture_field') {
    let field = String(args.field ?? '')
    const value = args.value
    field = ALIASES[field] ?? field
      if (EXTRA_FIELDS.has(field)) {
        const { data: cur } = await db.from('onboarding_sessions').select('extra').eq('session_id', sessionId).maybeSingle()
        const extra = { ...(cur?.extra ?? {}), [field]: String(value ?? '') }
        const okE = await update({ extra })
        return NextResponse.json(okE ? { success: true, field } : { success: false, error: 'Could not save' })
      }
    let patch: Record<string, unknown>
    if (field === 'full_name') {
      const parts = String(value ?? '').trim().split(/\s+/)
      patch = { first_name: parts[0] ?? '', last_name: parts.slice(1).join(' ') }
    } else if (ALLOWED.has(field)) {
      patch = { [field]: field === 'name_spelling_confirmed' ? value === true || value === 'true' : String(value ?? '') }
    } else {
      return NextResponse.json({ success: false, error: `Unknown field: ${field}` })
    }
    if (field === 'dob') {
      const age = ageOf(String(value ?? ''))
      if (age === null || age > 110) {
        return NextResponse.json({ success: false, error: 'That date was not understood. Ask for the month, day and four-digit year, and send it as YYYY-MM-DD.' })
      }
      if (age < MIN_AGE) {
        return NextResponse.json({ success: false, error: `ThriveAtHome enrolls adults ${MIN_AGE} and older, and this date of birth is under ${MIN_AGE}. Ask the caller to confirm the year. If it is correct, explain kindly and give the support line ${SUPPORT_PHONE}.` })
      }
    }
    const ok = await update(patch)
    return NextResponse.json(ok ? { success: true, field } : { success: false, error: 'Could not save' })
  }

  if (name === 'confirm_summary') {
    await update({ status: 'pending_confirmation' })
    const { data } = await db.from('onboarding_sessions')
      .select('first_name,last_name,preferred_name,phone,email,dob,address,emergency_contact_name,emergency_contact_phone,medications,conditions,extra')
      .eq('session_id', sessionId).maybeSingle()
    return NextResponse.json({ success: true, summary: data ?? {} })
  }

  if (name === 'submit_form') {
    const { data: row } = await db.from('onboarding_sessions')
      .select('first_name,last_name,preferred_name,phone,dob,emergency_contact_name,emergency_contact_phone')
      .eq('session_id', sessionId).maybeSingle()
    const missing: string[] = []
    if (!row?.first_name || !row?.last_name) missing.push('full name (first and last)')
    if (!row?.phone) missing.push('phone number')
    if (!row?.emergency_contact_name || !row?.emergency_contact_phone) missing.push('emergency contact name and phone number')
    const age = row?.dob ? ageOf(String(row.dob)) : null
    if (!row?.dob || age === null) missing.push('date of birth')
    else if (age < MIN_AGE) missing.push(`a valid date of birth (members must be ${MIN_AGE} or older)`)
    if (missing.length) {
      return NextResponse.json({ success: false, missing, error: `Not ready to submit. Still needed: ${missing.join(', ')}. Ask the member, save each answer with capture_field, then call submit_form again. Do not end the call yet.` })
    }
    const patch: Record<string, unknown> = { status: 'ready_to_submit' }
    if (!row.preferred_name) patch.preferred_name = row.first_name
    const ok = await update(patch)
    return NextResponse.json(ok
      ? { success: true, message: 'Everything is saved. You may now say goodbye.' }
      : { success: false, error: `Could not submit. Try once more, then give the support line ${SUPPORT_PHONE}.` })
  }

  if (name === 'flag_error') {
    await update({ status: 'error', error_type: String(args.error_type ?? 'save_failed') })
    return NextResponse.json({ success: true, recovery_options: ['fill_manually', 'try_again', 'call_in'], support_phone: SUPPORT_PHONE })
  }

  return NextResponse.json({ success: false, error: `Unknown tool: ${name}` })
}
