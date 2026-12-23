// Weekly family digest.
// Emails each member's family (only those who turned on check-in summaries) a summary of the past week's calls.
// Respects the member's own choice about family seeing call summaries. Never sends the same family member
// a digest twice within 6 days, so re-running the job is safe.
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { aiProvider, emailProvider } from '@/lib/providers'
import { digestFooter } from '@/lib/digestUnsub'
import type { Member as AiMember, CheckInCall as AiCheckInCall } from '@/lib/interfaces/AiProvider'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function toAiMember(m: Record<string, unknown>): AiMember {
  return {
    id: m.id as string,
    preferred_name: m.preferred_name as string,
    full_name: m.full_name as string,
    date_of_birth: m.date_of_birth as string,
    phone_number: m.phone_number as string,
    preferred_language: (m.preferred_language as string) ?? 'english',
    topics_enjoy: (m.topics_enjoy as string[]) ?? [],
    health_conditions: (m.health_conditions as string | null) ?? null,
    medications: (m.medications as string | null) ?? null,
    plan_tier: m.plan_tier as string,
  }
}

function toAiCall(c: Record<string, unknown>): AiCheckInCall {
  return {
    id: c.id as string,
    scheduled_at: (c.scheduled_at as string | null) ?? null,
    mood_score: (c.mood_score as number | null) ?? null,
    energy_score: (c.energy_score as number | null) ?? null,
    pain_score: (c.pain_score as number | null) ?? null,
    medication_taken: (c.medication_taken as boolean | null) ?? null,
    ai_summary: (c.ai_summary as string | null) ?? null,
    alert_flags: (c.alert_flags as string[]) ?? [],
  }
}

export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET
  const supplied = req.headers.get('x-cron-secret') ?? req.headers.get('authorization')?.replace('Bearer ', '') ?? ''
  if (!cronSecret || supplied !== cronSecret) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = createAdminClient() as any
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
  const sixDaysAgo = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString()

  const { data: members, error: membersError } = await db.from('members').select('*').eq('status', 'active')
  if (membersError) {
    console.error('[weekly-digest] Failed to fetch members:', membersError.message)
    return NextResponse.json({ ok: false, error: 'DB error' }, { status: 500 })
  }

  const results = { sent: 0, skipped: 0, private: 0, no_calls: 0, emails: 0, errors: 0 }

  for (const member of members ?? []) {
    try {
      if (member.family_can_see_call_summaries === false) { results.private++; continue }

      const { data: familyMembers } = await db.from('family_members')
        .select('id, email, relationship, role, notify_checkin_summary').eq('member_id', member.id)
      const recipients = (familyMembers ?? []).filter((fm: any) =>
        fm.role === 'family' && fm.notify_checkin_summary === true && fm.relationship !== 'self' && /.+@.+\..+/.test(String(fm.email ?? '')))
      if (recipients.length === 0) { results.skipped++; continue }

      const { data: calls } = await db.from('check_in_calls').select('*')
        .eq('member_id', member.id).eq('call_type', 'check_in').eq('status', 'completed')
        .gte('created_at', sevenDaysAgo).order('created_at', { ascending: false })
      if ((calls ?? []).length === 0) { results.no_calls++; continue }

      // Skip anyone who already got a digest in the last 6 days
      const fresh: any[] = []
      for (const fm of recipients) {
        const email = String(fm.email).trim().toLowerCase()
        const { data: prior } = await db.from('notification_queue').select('id')
          .eq('member_id', member.id).eq('email', email).eq('metadata->>source', 'weekly_digest')
          .gte('created_at', sixDaysAgo).limit(1)
        const already = (prior ?? []).length > 0
        if (!already) fresh.push({ ...fm, email })
      }
      if (fresh.length === 0) { results.skipped++; continue }

      const digestContent = await aiProvider.generateWeeklyDigest(
        toAiMember(member as Record<string, unknown>),
        (calls ?? []).map((c: any) => toAiCall(c as Record<string, unknown>))
      )

      const settled = await Promise.allSettled(
        fresh.map((fm: any) => emailProvider.sendWeeklyDigest(fm.email, member.preferred_name, digestContent + digestFooter(member.preferred_name, fm.id)))
      )
      for (let i = 0; i < settled.length; i++) {
        if (settled[i].status === 'fulfilled') {
          results.emails++
          const { error: markErr } = await db.from('notification_queue').insert({
            member_id: member.id, channel: 'email', email: fresh[i].email, subject: 'Weekly family digest',
            message: 'Weekly digest sent', status: 'sent', sent_at: new Date().toISOString(),
            metadata: { source: 'weekly_digest' },
          })
          if (markErr) console.error('[weekly-digest] could not record send:', markErr.message)
        } else { results.errors++; console.error('[weekly-digest] send failed:', (settled[i] as PromiseRejectedResult).reason) }
      }
      results.sent++
    } catch (e) {
      console.error(`[weekly-digest] Error processing member ${member.id}:`, e)
      results.errors++
    }
  }

  console.log('[weekly-digest] Complete:', results)
  return NextResponse.json({ ok: results.errors === 0, ...results }, { status: results.errors === 0 ? 200 : 500 })
}
