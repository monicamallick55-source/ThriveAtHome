import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

// Text-message consent for the signed-in person (a member, a family member, or both).
async function ctx() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const db = createAdminClient() as any
  const { data: member } = await db.from('members').select('id, phone_number, sms_opted_in').eq('supabase_auth_id', user.id).maybeSingle()
  const { data: fams } = await db.from('family_members').select('id, phone, sms_opted_in').eq('supabase_auth_id', user.id)
  return { user, db, member, fams: (fams ?? []) as any[] }
}

function toE164(raw: string): string | null {
  const d = raw.replace(/\D/g, '')
  if (d.length === 10) return '+1' + d
  if (d.length === 11 && d.startsWith('1')) return '+' + d
  return null
}

export async function GET() {
  const c = await ctx()
  if (!c) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const phone = c.member?.phone_number ?? c.fams.find(f => f.phone)?.phone ?? null
  const optedIn = Boolean(c.member?.sms_opted_in) || c.fams.some(f => f.sms_opted_in)
  return NextResponse.json({ optedIn, phone, hasAccount: Boolean(c.member || c.fams.length) })
}

export async function POST(req: NextRequest) {
  const c = await ctx()
  if (!c) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  if (!c.member && c.fams.length === 0) return NextResponse.json({ error: 'No account found.' }, { status: 404 })

  const body = await req.json().catch(() => ({})) as { opt_in?: boolean; phone?: string }
  const optIn = body.opt_in === true
  const given = typeof body.phone === 'string' ? body.phone.trim() : ''
  let phone: string | null = null
  if (given) {
    phone = toE164(given)
    if (!phone) return NextResponse.json({ error: 'Please enter a 10-digit US mobile number.' }, { status: 400 })
  }
  const existing = c.member?.phone_number ?? c.fams.find(f => f.phone)?.phone ?? null
  if (optIn && !phone && !existing) return NextResponse.json({ error: 'Please enter your mobile number to turn on texts.' }, { status: 400 })

  const wasOptedIn = Boolean(c.member?.sms_opted_in) || c.fams.some(f => f.sms_opted_in)
  const stamp = optIn ? new Date().toISOString() : null
  const patch: Record<string, unknown> = { sms_opted_in: optIn, sms_opted_in_at: stamp }
  if (c.member) {
    const { error } = await c.db.from('members').update(phone ? { ...patch, phone_number: phone } : patch).eq('id', c.member.id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  }
  if (c.fams.length) {
    const { error } = await c.db.from('family_members').update(phone ? { ...patch, phone } : patch).eq('supabase_auth_id', c.user.id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  }
  // First time opting in: queue the confirmation text (sent only when SMS_ENABLED=true)
  if (optIn && !wasOptedIn && process.env.SMS_ENABLED === 'true') {
    try {
      const to = phone ?? (existing ? (toE164(String(existing)) ?? String(existing)) : null)
      if (to) {
        const row: Record<string, unknown> = {
          channel: 'sms',
          phone: to,
          message: 'ThriveAtHome: You are signed up for reminder and alert texts. Msg frequency varies. Msg and data rates may apply. Reply HELP for help or STOP to opt out. thriveathome.app/sms',
          scheduled_at: new Date().toISOString(),
          status: 'pending',
          metadata: { source: 'sms_opt_in_confirmation' },
        }
        if (c.member?.id) row.member_id = c.member.id
        const { error: qErr } = await c.db.from('notification_queue').insert(row)
        if (qErr) console.error('[sms-consent] confirmation queue failed:', qErr.message)
      }
    } catch (e) { console.error('[sms-consent] confirmation failed:', e) }
  }
  return NextResponse.json({ ok: true, optedIn: optIn })
}
