import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const LIMITS: Record<string, number> = { basics: 3, basic: 3, complete: 8, premier: 8 }

async function ctx() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const db = createAdminClient() as any
  const { data: member } = await db
    .from('members').select('id, full_name, preferred_name, plan_tier')
    .eq('supabase_auth_id', user.id).maybeSingle()
  let plan: string = member?.plan_tier ?? 'basics'
  const { data: sub } = await db.from('member_subscriptions').select('plan_tier').eq('auth_user_id', user.id).maybeSingle()
  if (sub?.plan_tier) plan = sub.plan_tier
  return { user, db, member, plan: String(plan).toLowerCase() }
}

async function seats(db: any, memberId: string, ownerAuthId: string) {
  const { data: fam } = await db
    .from('family_members').select('id, full_name, email, relationship, supabase_auth_id')
    .eq('member_id', memberId)
  const members = (fam ?? []).filter((f: any) => f.supabase_auth_id !== ownerAuthId && f.relationship !== 'self')
  const { data: inv } = await db
    .from('family_invites').select('id, email, token, created_at')
    .eq('owner_auth_user_id', ownerAuthId).eq('status', 'pending')
  return { members, invites: inv ?? [] }
}

export async function GET() {
  const c = await ctx()
  if (!c) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  if (!c.member) return NextResponse.json({ isOwner: false })
  const limit = LIMITS[c.plan] ?? 3
  const { members, invites } = await seats(c.db, c.member.id, c.user.id)
  return NextResponse.json({
    isOwner: true, plan: c.plan, limit: null, used: members.length + invites.length,
    members: members.map((m: any) => ({ id: m.id, name: m.full_name || m.email || 'Family member', email: m.email })),
    invites,
  })
}

export async function POST(req: NextRequest) {
  const c = await ctx()
  if (!c) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  if (!c.member) return NextResponse.json({ error: 'Only the account holder can invite family.' }, { status: 403 })
  const body = await req.json().catch(() => null)
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  if (!EMAIL_RE.test(email)) return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
  if (email === (c.user.email || '').toLowerCase()) return NextResponse.json({ error: 'That is your own email address.' }, { status: 400 })

  const limit = LIMITS[c.plan] ?? 3
  const { members, invites } = await seats(c.db, c.member.id, c.user.id)
  if (members.length + invites.length >= limit) {
    return NextResponse.json({ error: `Your plan includes ${limit} family members.${limit < 8 ? ' Upgrade to Complete for 8.' : ''}` }, { status: 403 })
  }
  if (invites.some((i: any) => i.email.toLowerCase() === email) || members.some((m: any) => (m.email || '').toLowerCase() === email)) {
    return NextResponse.json({ error: 'That person has already been invited.' }, { status: 409 })
  }

  const token = crypto.randomUUID()
  const { error } = await c.db.from('family_invites').insert({
    owner_auth_user_id: c.user.id, email, token, status: 'pending',
  })
  if (error) return NextResponse.json({ error: 'Could not create the invite: ' + error.message }, { status: 500 })

  const base = process.env.NEXT_PUBLIC_APP_URL || 'https://thriveathome.app'
  const link = `${base}/family-invite/${token}`
  const who = c.member.preferred_name || c.member.full_name || 'Someone you know'
  let emailSent = false
  try {
    const key = process.env.RESEND_API_KEY
    if (key) {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: 'ThriveAtHome <welcome@thriveathome.app>',
          to: [email],
          subject: `${who} invited you to join their ThriveAtHome family`,
          text: `${who} has invited you to follow along and stay connected on ThriveAtHome.\n\nJoining is free for family members. Use this email address when you create your account:\n\n${link}\n\nIf you were not expecting this, you can ignore this email.`,
        }),
      })
      emailSent = r.ok
    }
  } catch { /* link is still shown to the member */ }

  return NextResponse.json({ ok: true, link, emailSent }, { status: 201 })
}

export async function DELETE(req: NextRequest) {
  const c = await ctx()
  if (!c) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const id = req.nextUrl.searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })
  const { error } = await c.db.from('family_invites').update({ status: 'revoked' })
    .eq('id', id).eq('owner_auth_user_id', c.user.id).eq('status', 'pending')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
