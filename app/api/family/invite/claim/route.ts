import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

const LIMITS: Record<string, number> = { basics: 3, basic: 3, complete: 8, premier: 8 }

export async function GET(req: NextRequest) {
  const origin = req.nextUrl.origin
  const token = req.cookies.get('tah_invite')?.value
  const go = (path: string, clear = true) => {
    const r = NextResponse.redirect(`${origin}${path}`)
    if (clear) r.cookies.set('tah_invite', '', { path: '/', maxAge: 0 })
    return r
  }
  if (!token) return go('/dashboard', false)

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return go(`/family-invite/${token}`, false)

  const db = createAdminClient() as any
  const { data: inv } = await db.from('family_invites').select('*').eq('token', token).maybeSingle()
  if (!inv || inv.status !== 'pending') return go(`/family-invite/${token}?error=used`)
  if ((user.email || '').toLowerCase() !== String(inv.email).toLowerCase()) return go(`/family-invite/${token}?error=email`, false)

  const { data: owner } = await db.from('members').select('id, plan_tier').eq('supabase_auth_id', inv.owner_auth_user_id).maybeSingle()
  if (!owner) return go(`/family-invite/${token}?error=used`)
  let plan: string = owner.plan_tier ?? 'basics'
  const { data: sub } = await db.from('member_subscriptions').select('plan_tier').eq('auth_user_id', inv.owner_auth_user_id).maybeSingle()
  if (sub?.plan_tier) plan = sub.plan_tier
  const limit = LIMITS[String(plan).toLowerCase()] ?? 3
  const { data: fam } = await db.from('family_members').select('supabase_auth_id, relationship').eq('member_id', owner.id)
  const used = (fam ?? []).filter((f: any) => f.supabase_auth_id !== inv.owner_auth_user_id && f.relationship !== 'self').length
  if (used >= limit) return go(`/family-invite/${token}?error=full`)

  const { data: row } = await db.from('family_members').select('id, role').eq('supabase_auth_id', user.id).maybeSingle()
  if (row && row.role && row.role !== 'family') return go(`/family-invite/${token}?error=role`)
  if (row) {
    const { error } = await db.from('family_members').update({ member_id: owner.id, relationship: 'family' }).eq('id', row.id)
    if (error) return go(`/family-invite/${token}?error=failed`, false)
  } else {
    const { error } = await db.from('family_members').insert({
      member_id: owner.id, supabase_auth_id: user.id, email: user.email,
      full_name: (user.user_metadata as any)?.full_name || user.email, role: 'family', relationship: 'family',
    })
    if (error) return go(`/family-invite/${token}?error=failed`, false)
  }
  await db.from('family_invites').update({ status: 'accepted', accepted_auth_user_id: user.id }).eq('id', inv.id)
  return go('/dashboard')
}
