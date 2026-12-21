import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

const csv = (v: unknown) => {
  const s = v == null ? '' : String(v)
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })

  const db = createAdminClient() as any
  const { data: v } = await db.from('volunteers')
    .select('id, full_name, email').eq('email', user.email).maybeSingle()
  if (!v) return NextResponse.json({ error: 'Volunteer profile not found' }, { status: 404 })

  const { data: rows, error } = await db.from('volunteer_hours')
    .select('activity_date, hours, activity_type, description, verified')
    .eq('volunteer_id', v.id).order('activity_date', { ascending: true })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const list = rows ?? []
  const total = list.reduce((n: number, r: any) => n + Number(r.hours || 0), 0)
  const verified = list.filter((r: any) => r.verified).reduce((n: number, r: any) => n + Number(r.hours || 0), 0)
  const lines = [
    ['Volunteer', v.full_name ?? '', 'Email', v.email ?? ''].map(csv).join(','),
    '',
    ['Date', 'Hours', 'Activity', 'Description', 'Verified by ThriveAtHome'].join(','),
    ...list.map((r: any) => [r.activity_date, r.hours, r.activity_type, r.description, r.verified ? 'Yes' : 'Pending'].map(csv).join(',')),
    '',
    ['Total hours', total.toFixed(2), '', 'Verified hours', verified.toFixed(2)].map(csv).join(','),
  ]
  return new NextResponse(lines.join('\r\n'), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="thriveathome-volunteer-hours.csv"',
    },
  })
}
