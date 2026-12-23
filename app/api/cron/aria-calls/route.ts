// Aria check-in calls.
// Places a call only inside the member's preferred window (morning 9-12, afternoon 1-5, member's local time),
// at most once per their check-in frequency, and never to someone who has not opted in.
// Also keeps the welcome-call and Aria-intro follow-up tasks for new members.
// Test one member any time with ?only=<member id>&force=1 (still needs the cron secret + opt-in).
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { agentIdFor } from '@/lib/voice/agents'

export const dynamic = 'force-dynamic'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

function authOk(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) return false
  const h = req.headers.get('x-cron-secret') ?? req.headers.get('authorization')?.replace('Bearer ', '')
  return h === secret
}

// The stored timezone is a database default for everyone, so the ZIP code decides when we have one.
function zoneFor(zip: string | null | undefined, stored: string | null | undefined): string {
  const z = String(zip ?? '').trim()
  if (/^\d{5}/.test(z)) {
    const p3 = Number(z.slice(0, 3)), p2 = Number(z.slice(0, 2)), d = Number(z[0])
    if (p3 === 967 || p3 === 968) return 'Pacific/Honolulu'
    if (p3 >= 995) return 'America/Anchorage'
    if (p3 >= 850 && p3 <= 865) return 'America/Phoenix'
    if (p3 === 798 || p3 === 799 || p3 === 885) return 'America/Denver'
    if (p3 >= 889 && p3 <= 898) return 'America/Los_Angeles'
    if (p3 >= 370 && p3 <= 376) return 'America/Chicago'
    if (p2 === 35 || p2 === 36 || (p3 >= 380 && p3 <= 397)) return 'America/Chicago'
    if (d <= 4) return 'America/New_York'
    if (d >= 5 && d <= 7) return 'America/Chicago'
    if (d === 8) return 'America/Denver'
    return 'America/Los_Angeles'
  }
  return stored || 'America/New_York'
}

function localParts(ms: number, zone: string): { date: string; hour: number } {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' })
  const o: Record<string, string> = {}
  for (const p of f.formatToParts(new Date(ms))) o[p.type] = p.value
  return { date: `${o.year}-${o.month}-${o.day}`, hour: Number(o.hour) }
}

function dayNumber(date: string): number { const [y, m, d] = date.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000) }

function inWindow(pref: string | null | undefined, hour: number): boolean {
  if (pref === 'morning') return hour >= 9 && hour < 12
  if (pref === 'afternoon') return hour >= 13 && hour < 17
  return false
}

function dueByFrequency(freq: string | null | undefined, lastMs: number | null, nowMs: number, zone: string): boolean {
  if (lastMs == null) return true
  const gap = dayNumber(localParts(nowMs, zone).date) - dayNumber(localParts(lastMs, zone).date)
  const need = freq === 'weekly' ? 7 : freq === 'every_other_day' ? 2 : 1
  return gap >= need
}

function toE164(p: string | null | undefined): string | null {
  const raw = String(p ?? '').trim()
  if (/^\+\d{10,15}$/.test(raw)) return raw
  const d = raw.replace(/\D/g, '')
  if (d.length === 10) return '+1' + d
  if (d.length === 11 && d[0] === '1') return '+' + d
  return null
}

export async function POST(request: NextRequest) {
  if (!authOk(request)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const nowMs = Date.now()
  const url = new URL(request.url)
  const only = url.searchParams.get('only')
  const force = url.searchParams.get('force') === '1' && !!only
  const day21 = new Date(nowMs - 21 * 24 * 60 * 60 * 1000)
  const day22 = new Date(nowMs - 22 * 24 * 60 * 60 * 1000)
  const day2 = new Date(nowMs - 2 * 24 * 60 * 60 * 1000)

  if (!only) {
    const { data: newMembers } = await supabase.from('members').select('id,aria_call_opted_in,created_at')
      .eq('status', 'active').gte('created_at', day2.toISOString())
    for (const m of newMembers ?? []) {
      if (!m.aria_call_opted_in) {
        const { count } = await supabase.from('navigator_tasks').select('id', { count: 'exact', head: true })
          .eq('member_id', m.id).eq('task_type', 'welcome_call')
        if (!count) await supabase.from('navigator_tasks').insert({
          member_id: m.id, task_type: 'welcome_call', priority: 'high', status: 'pending',
          description: 'Personal welcome call — do not mention Aria (Launch Protocol days 1–7)',
          due_by: new Date(new Date(m.created_at).getTime() + 24 * 60 * 60 * 1000).toISOString(),
        }).catch(console.error)
      }
    }
    const { data: d21 } = await supabase.from('members').select('id')
      .eq('status', 'active').eq('aria_call_opted_in', false)
      .lte('created_at', day21.toISOString()).gte('created_at', day22.toISOString())
    for (const m of d21 ?? []) {
      const { count } = await supabase.from('navigator_tasks').select('id', { count: 'exact', head: true })
        .eq('member_id', m.id).eq('task_type', 'aria_intro')
      if (!count) await supabase.from('navigator_tasks').insert({
        member_id: m.id, task_type: 'aria_intro', priority: 'medium', status: 'pending',
        description: 'Offer Aria (play sample call if wanted). Default is NO.',
      }).catch(console.error)
    }
  }

  const agentId = agentIdFor('aria')
  if (!agentId) { console.warn('[Cron/aria] agent id not set — stub mode'); return NextResponse.json({ ok: true, mode: 'stub', called: 0 }) }

  let q = supabase.from('members')
    .select('id,phone_number,preferred_call_time,check_in_frequency,timezone,zip_code,last_aria_call_at')
    .eq('status', 'active').eq('aria_call_opted_in', true).eq('checkin_preference', 'aria')
  if (only) q = q.eq('id', only)
  const { data: members, error } = await q
  if (error) { console.error('[Cron/aria] read failed:', error.message); return NextResponse.json({ ok: false, error: error.message }, { status: 500 }) }

  const out = { called: 0, not_due: 0, no_time: 0, no_phone: 0, failed: 0 }
  for (const m of members ?? []) {
    const to = toE164(m.phone_number)
    if (!to) { out.no_phone++; continue }
    if (!force) {
      if (!m.preferred_call_time) { out.no_time++; continue }
      const zone = zoneFor(m.zip_code, m.timezone)
      const lp = localParts(nowMs, zone)
      const lastMs = m.last_aria_call_at ? new Date(m.last_aria_call_at).getTime() : null
      if (!inWindow(m.preferred_call_time, lp.hour) || !dueByFrequency(m.check_in_frequency, lastMs, nowMs, zone)) { out.not_due++; continue }
    }
    const prevLast = m.last_aria_call_at ?? null
    // Mark first so an overlapping run cannot call the same person twice.
    await supabase.from('members').update({ last_aria_call_at: new Date(nowMs).toISOString() }).eq('id', m.id)
    const r = await fetch('https://api.retellai.com/v2/create-phone-call', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${process.env.RETELL_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from_number: process.env.TWILIO_PHONE_NUMBER, to_number: to,
        agent_id: agentId, metadata: { member_id: m.id, call_type: 'check_in' } }),
    }).catch(e => { console.error('[Aria] call failed:', e); return null })
    if (r?.ok) out.called++
    else {
      out.failed++
      console.error('[Aria] Retell refused call, status', r?.status)
      await supabase.from('members').update({ last_aria_call_at: prevLast }).eq('id', m.id)
    }
    await new Promise(res => setTimeout(res, 200))
  }
  return NextResponse.json({ ok: out.failed === 0, ...out }, { status: out.failed === 0 ? 200 : 502 })
}
export async function GET(req: NextRequest) { return POST(req) }
