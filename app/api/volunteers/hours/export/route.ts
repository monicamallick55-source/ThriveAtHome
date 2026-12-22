import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { getVolunteerByAuthId } from '@/lib/data/volunteers'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

function csvCell(v: unknown): string {
  const s = String(v ?? '')
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

// Downloads the signed-in volunteer's service hours as a spreadsheet (CSV).
export async function GET() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })

  const { data: volunteer } = await getVolunteerByAuthId(user.id)
  if (!volunteer) return NextResponse.json({ error: 'Volunteer account not found' }, { status: 404 })

  const db = createAdminClient() as any
  const { data: visits } = await db.from('volunteer_visits')
    .select('visit_date, duration_minutes, visit_type, verified, member_id')
    .eq('volunteer_id', volunteer.id)
  const { data: logged } = await db.from('volunteer_hours')
    .select('activity_date, hours, activity_type, description, verified, member_id')
    .eq('volunteer_id', volunteer.id)

  type Row = { date: string; activity: string; hours: number; verified: boolean; key: string }
  const rows: Row[] = []
  const seen = new Set<string>()
  const add = (date: string, activity: string, hours: number, verified: boolean, member: string) => {
    const h = Math.round(hours * 100) / 100
    const key = `${date}|${member}|${h}`
    if (seen.has(key)) return
    seen.add(key)
    rows.push({ date, activity, hours: h, verified, key })
  }
  for (const v of (visits ?? [])) add(String(v.visit_date ?? ''), String(v.visit_type ?? 'visit').replace(/_/g, ' '), Number(v.duration_minutes ?? 0) / 60, v.verified === true, String(v.member_id ?? ''))
  for (const h of (logged ?? [])) add(String(h.activity_date ?? ''), String(h.description || h.activity_type || 'volunteer service').replace(/_/g, ' '), Number(h.hours ?? 0), h.verified === true, String(h.member_id ?? ''))
  rows.sort((a, b) => a.date.localeCompare(b.date))

  const total = rows.reduce((s, r) => s + r.hours, 0)
  const verifiedTotal = rows.filter(r => r.verified).reduce((s, r) => s + r.hours, 0)

  const lines = [
    ['Volunteer', volunteer.full_name ?? ''].map(csvCell).join(','),
    '',
    ['Date', 'Activity', 'Hours', 'Verified'].join(','),
    ...rows.map(r => [r.date, r.activity, r.hours.toFixed(2), r.verified ? 'Yes' : 'No'].map(csvCell).join(',')),
    '',
    ['Total hours', '', total.toFixed(2), ''].join(','),
    ['Verified hours', '', verifiedTotal.toFixed(2), ''].join(','),
  ]
  return new NextResponse(lines.join('\r\n') + '\r\n', {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="my-volunteer-hours.csv"',
    },
  })
}
