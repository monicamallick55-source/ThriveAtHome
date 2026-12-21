import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

async function myMemberId(): Promise<{ db: any; memberId: string | null } | null> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const db = createAdminClient() as any
  const { data: m } = await db.from('members').select('id').eq('supabase_auth_id', user.id).maybeSingle()
  return { db, memberId: m?.id ?? null }
}

// Circles the member can see: open circles, plus private ones they belong to or were invited to.
// Other members' ids are never sent to the browser, only a head count.
export async function GET() {
  const me = await myMemberId()
  if (!me) return NextResponse.json({ circles: [] })
  const { data, error } = await me.db
    .from('grief_circles')
    .select('id, name, description, loss_type, format, schedule_text, max_members, status, is_private, next_session_at, grief_circle_members(member_id, status, joined_at)')
    .in('status', ['forming', 'active'])
    .order('next_session_at', { ascending: true, nullsFirst: false })
  if (error) {
    console.error('[grief-circles] load failed:', error.message)
    return NextResponse.json({ circles: [] })
  }
  const circles = (data ?? [])
    .map((c: any) => {
      const all: any[] = c.grief_circle_members ?? []
      const mine = all.filter(m => m.member_id === me.memberId)
      const active = all.filter(m => m.status === 'active').length
      return { ...c, grief_circle_members: mine, member_count: active, is_full: c.max_members ? active >= c.max_members : false }
    })
    .filter((c: any) => !c.is_private || c.grief_circle_members.length > 0)
  return NextResponse.json({ circles })
}

export async function POST() {
  return NextResponse.json({ error: 'Staff only' }, { status: 403 })
}
