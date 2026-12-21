import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { HOME_SAFETY_ITEMS } from '@/lib/data/homeSafetyChecklist'

async function ctx() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const db = createAdminClient() as any
  const { data: m } = await db.from('members').select('id').eq('supabase_auth_id', user.id).maybeSingle()
  let memberId: string | null = m?.id ?? null
  if (!memberId) {
    const { data: fm } = await db.from('family_members').select('member_id').eq('supabase_auth_id', user.id).maybeSingle()
    memberId = fm?.member_id ?? null
  }
  return { db, memberId }
}

async function load(db: any, memberId: string) {
  const { data: profile } = await db.from('home_safety_profiles').select('*').eq('member_id', memberId).maybeSingle()
  if (!profile) return { profile: null, checklist: [] }
  const { data: done } = await db.from('home_safety_completions').select('item_id, completed_at').eq('member_id', memberId)
  const doneMap = new Map<string, string>((done ?? []).map((d: any) => [d.item_id, d.completed_at]))
  const checklist = HOME_SAFETY_ITEMS.map(i => ({
    ...i, completed: doneMap.has(i.id), completed_at: doneMap.get(i.id) ?? undefined,
  }))
  return { profile, checklist }
}

export async function GET() {
  const c = await ctx()
  if (!c) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  if (!c.memberId) return NextResponse.json({ profile: null, checklist: [] })
  return NextResponse.json(await load(c.db, c.memberId))
}

export async function POST(req: NextRequest) {
  const c = await ctx()
  if (!c) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  if (!c.memberId) return NextResponse.json({ error: 'No member account found.' }, { status: 404 })
  const b = await req.json().catch(() => ({})) as Record<string, any>
  const floors = Math.min(Math.max(parseInt(String(b.floors ?? 1), 10) || 1, 1), 20)
  const { error } = await c.db.from('home_safety_profiles').upsert({
    member_id: c.memberId,
    home_type: String(b.home_type ?? 'house').slice(0, 40),
    floors,
    emergency_contact_name: b.emergency_contact_name ? String(b.emergency_contact_name).slice(0, 120) : null,
    emergency_contact_phone: b.emergency_contact_phone ? String(b.emergency_contact_phone).slice(0, 40) : null,
  }, { onConflict: 'member_id' })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(await load(c.db, c.memberId), { status: 201 })
}

export async function PATCH(req: NextRequest) {
  const c = await ctx()
  if (!c) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  if (!c.memberId) return NextResponse.json({ error: 'No member account found.' }, { status: 404 })
  const b = await req.json().catch(() => ({})) as { item_id?: string; completed?: boolean }
  if (!b.item_id || !HOME_SAFETY_ITEMS.some(i => i.id === b.item_id)) {
    return NextResponse.json({ error: 'Unknown checklist item' }, { status: 400 })
  }
  const q = b.completed
    ? c.db.from('home_safety_completions').upsert({ member_id: c.memberId, item_id: b.item_id, completed_at: new Date().toISOString() }, { onConflict: 'member_id,item_id' })
    : c.db.from('home_safety_completions').delete().eq('member_id', c.memberId).eq('item_id', b.item_id)
  const { error } = await q
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
