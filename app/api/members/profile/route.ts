import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getFamilyMemberByAuthId } from '@/lib/data/family'

const TEXT = [
  'full_name', 'preferred_name', 'phone_number', 'preferred_language', 'preferred_call_time',
  'address', 'zip_code', 'health_conditions', 'medications', 'topics_avoid', 'interests',
  'faith_preference', 'preferred_contact_method', 'doctor_name', 'doctor_phone',
  'emergency_contact_1_name', 'emergency_contact_1_phone', 'emergency_contact_1_rel',
  'emergency_contact_2_name', 'emergency_contact_2_phone', 'emergency_contact_2_rel',
  'directory_bio', 'check_in_frequency', 'date_of_birth',
]
const BOOL = [
  'lives_alone', 'aria_call_opted_in', 'family_can_see_mood', 'family_can_see_call_summaries',
  'family_can_see_service_history', 'family_can_see_alerts', 'directory_opt_in', 'celebration_opt_out',
]
const LIST = ['topics_enjoy', 'mobility_devices']
const COLUMNS = ['id', 'plan_tier', ...TEXT, ...BOOL, ...LIST].join(',')

async function resolve() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const db = createAdminClient() as any
  const { data: m } = await db.from('members').select('id').eq('supabase_auth_id', user.id).maybeSingle()
  let id: string | null = m?.id ?? null
  if (!id) {
    const { data: fm } = await getFamilyMemberByAuthId(user.id)
    id = fm?.member_id ?? null
  }
  return id ? { db, id } : null
}

export async function GET() {
  const ctx = await resolve()
  if (!ctx) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const { data, error } = await ctx.db.from('members').select(COLUMNS).eq('id', ctx.id).maybeSingle()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ member: data })
}

export async function PATCH(req: NextRequest) {
  const ctx = await resolve()
  if (!ctx) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  let body: Record<string, unknown>
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Bad request' }, { status: 400 }) }

  const update: Record<string, unknown> = {}
  for (const k of TEXT) {
    if (!(k in body)) continue
    const v = body[k]
    if (v === null || v === '') update[k] = null
    else if (typeof v === 'string' && v.length <= 1000) update[k] = v.trim()
    else return NextResponse.json({ error: `Invalid value for ${k}` }, { status: 400 })
  }
  if ('full_name' in update && !update.full_name) {
    return NextResponse.json({ error: 'Full name is required' }, { status: 400 })
  }
  for (const k of BOOL) {
    if (!(k in body)) continue
    if (typeof body[k] !== 'boolean') return NextResponse.json({ error: `Invalid value for ${k}` }, { status: 400 })
    update[k] = body[k]
  }
  for (const k of LIST) {
    if (!(k in body)) continue
    const v = body[k]
    if (!Array.isArray(v) || v.length > 40 || v.some((x) => typeof x !== 'string' || x.length > 80)) {
      return NextResponse.json({ error: `Invalid value for ${k}` }, { status: 400 })
    }
    update[k] = v.map((x: string) => x.trim()).filter(Boolean)
  }
  if (!Object.keys(update).length) return NextResponse.json({ error: 'Nothing to update' }, { status: 400 })
  update.updated_at = new Date().toISOString()

  const { error } = await ctx.db.from('members').update(update).eq('id', ctx.id)
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}
