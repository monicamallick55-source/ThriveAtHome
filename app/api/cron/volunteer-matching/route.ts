import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { rankVolunteers } from '@/lib/volunteers/matching'

export const dynamic = 'force-dynamic'

// Finds the best volunteers for each open request and tells them by email.
// If nobody fits, a task goes to the navigators so a person can match it by hand.
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  const auth = req.headers.get('authorization') ?? ''
  const alt = req.headers.get('x-cron-secret') ?? ''
  if (!secret || (auth !== `Bearer ${secret}` && alt !== secret)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const db = createAdminClient() as any
  const out = { needs: 0, offered: 0, escalated: 0, skipped: 0, errors: 0 }

  const { data: volunteers } = await db.from('volunteers').select('*').eq('status', 'active')
  const { data: needs } = await db.from('member_needs')
    .select('id, member_id, need_type, title, preferred_date, urgency, created_at')
    .eq('status', 'open').order('created_at', { ascending: true }).limit(50)

  for (const need of (needs ?? [])) {
    out.needs++
    try {
      // Already offered or escalated? Don't repeat.
      const { data: prior } = await db.from('notification_queue').select('id')
        .contains('metadata', { source: 'volunteer_offer', need_id: need.id }).limit(1)
      const { data: priorTask } = await db.from('navigator_tasks').select('id')
        .eq('source', 'volunteer_match').eq('source_id', need.id).limit(1)
      if ((prior ?? []).length > 0 || (priorTask ?? []).length > 0) { out.skipped++; continue }

      const { data: member } = await db.from('members')
        .select('lat, lng, zip_code, preferred_language').eq('id', need.member_id).maybeSingle()

      const ranked = rankVolunteers(volunteers ?? [], { need_type: need.need_type, preferred_date: need.preferred_date, urgency: need.urgency, member })

      if (ranked.length === 0) {
        const { error } = await db.from('navigator_tasks').insert({
          member_id: need.member_id,
          task_type: 'volunteer_match',
          title: `No volunteer match: ${need.title ?? need.need_type ?? 'request'}`,
          description: 'No available volunteer fits this request (skills, distance, availability). Please match one by hand.',
          priority: need.urgency === 'urgent' ? 'high' : 'medium',
          status: 'pending',
          source: 'volunteer_match',
          source_id: need.id,
        })
        if (error) { out.errors++; console.error('[volunteer-matching] task insert failed:', error.message) } else out.escalated++
        continue
      }

      for (const m of ranked) {
        const email = String(m.volunteer.email ?? '').trim()
        if (!email) continue
        const { error } = await db.from('notification_queue').insert({
          channel: 'email',
          email,
          subject: 'A neighbor near you could use your help',
          message: `Hello ${String(m.volunteer.full_name ?? '').split(' ')[0] || 'there'}, a ThriveAtHome member needs help with ${need.title ?? need.need_type}. You are a good fit (${m.reasons.join(', ')}). Open your volunteer dashboard to accept it. First to accept takes it.`,
          scheduled_at: new Date().toISOString(),
          status: 'pending',
          metadata: { source: 'volunteer_offer', need_id: need.id, volunteer_id: m.volunteer.id, score: m.score },
        })
        if (error) { out.errors++; console.error('[volunteer-matching] offer insert failed:', error.message) } else out.offered++
      }
    } catch (e) { out.errors++; console.error('[volunteer-matching]', e) }
  }
  return NextResponse.json({ ok: true, ...out })
}
