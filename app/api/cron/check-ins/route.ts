// Missed check-in escalation.
// When a check-in call ends unanswered (check_in_calls.status = 'missed'), this flags it for
// follow-up and tells the family members who asked to be told. Runs hourly; each missed call is
// handled once. A failure returns an error status so the scheduler shows it instead of hiding it.
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

async function run(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  const supplied = req.headers.get('x-cron-secret') ?? req.headers.get('authorization')?.replace('Bearer ', '') ?? ''
  if (!secret || supplied !== secret) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const db = createAdminClient() as any
  const out = { missed: 0, escalated: 0, skipped: 0, family_emails: 0, family_texts: 0, errors: 0 }
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

  const { data: missedCalls, error } = await db.from('check_in_calls')
    .select('id, member_id, created_at')
    .eq('call_type', 'check_in').eq('status', 'missed')
    .gte('created_at', since).order('created_at', { ascending: true }).limit(200)
  if (error) {
    console.error('[check-ins] could not read calls:', error.message)
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 })
  }

  for (const call of (missedCalls ?? [])) {
    out.missed++
    try {
      if (!call.member_id) { out.skipped++; continue }

      // Already handled?
      const { data: prior } = await db.from('navigator_tasks').select('id')
        .eq('source', 'check_in_missed').eq('source_id', call.id).limit(1)
      if ((prior ?? []).length > 0) { out.skipped++; continue }

      // Did a later check-in call get through? Then nothing to escalate.
      const { data: later } = await db.from('check_in_calls').select('id')
        .eq('member_id', call.member_id).eq('call_type', 'check_in').eq('status', 'completed')
        .gte('created_at', call.created_at).limit(1)
      if ((later ?? []).length > 0) { out.skipped++; continue }

      const { data: member } = await db.from('members')
        .select('id, full_name, preferred_name').eq('id', call.member_id).maybeSingle()
      const name = String(member?.preferred_name || String(member?.full_name ?? '').split(' ')[0] || 'your family member')

      // 1. Follow-up task (also marks this call as handled)
      const { error: taskErr } = await db.from('navigator_tasks').insert({
        member_id: call.member_id,
        task_type: 'missed_checkin',
        title: `Missed check-in: ${name}`,
        description: `${name} did not answer their check-in call. Please try to reach them or their family and confirm they are okay.`,
        priority: 'high',
        status: 'pending',
        source: 'check_in_missed',
        source_id: call.id,
      })
      if (taskErr) { out.errors++; console.error('[check-ins] task insert failed:', taskErr.message); continue }
      out.escalated++

      // 2. Family who asked to hear about missed calls (not the member themself)
      const { data: fams } = await db.from('family_members')
        .select('email, phone, sms_opted_in, relationship, role, notify_missed_call')
        .eq('member_id', call.member_id)
      const emails = new Set<string>()
      const phones = new Set<string>()
      for (const fm of (fams ?? [])) {
        if (fm.role !== 'family' || fm.relationship === 'self' || fm.notify_missed_call === false) continue
        const e = String(fm.email ?? '').trim().toLowerCase()
        if (e) emails.add(e)
        const ph = String(fm.phone ?? '').trim()
        if (ph && fm.sms_opted_in === true) phones.add(ph)
      }
      const now = new Date().toISOString()
      for (const e of emails) {
        const { error: qErr } = await db.from('notification_queue').insert({
          member_id: call.member_id, channel: 'email', email: e,
          subject: `We could not reach ${name} for their check-in`,
          message: `${name} did not answer their ThriveAtHome check-in call today. We have flagged this for follow-up. If you are able, please give ${name} a call. You can also reach us any time at (650) 760-9680.`,
          scheduled_at: now, status: 'pending', metadata: { source: 'missed_checkin', call_id: call.id },
        })
        if (qErr) { out.errors++; console.error('[check-ins] email queue failed:', qErr.message) } else out.family_emails++
      }
      if (process.env.SMS_ENABLED === 'true') {
        for (const ph of phones) {
          const { error: qErr } = await db.from('notification_queue').insert({
            member_id: call.member_id, channel: 'sms', phone: ph,
            message: `ThriveAtHome: We could not reach ${name} for their check-in today. Please call us at (650) 760-9680. Reply STOP to opt out.`,
            scheduled_at: now, status: 'pending', metadata: { source: 'missed_checkin', call_id: call.id },
          })
          if (qErr) { out.errors++; console.error('[check-ins] sms queue failed:', qErr.message) } else out.family_texts++
        }
      }
    } catch (e) { out.errors++; console.error('[check-ins]', e) }
  }
  return NextResponse.json({ ok: out.errors === 0, ...out }, { status: out.errors === 0 ? 200 : 500 })
}

export async function POST(req: NextRequest) { return run(req) }
export async function GET(req: NextRequest) { return run(req) }
