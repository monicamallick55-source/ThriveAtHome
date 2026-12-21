import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

// The senior's own family members, for pickers such as Send a gift.
export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  const db = createAdminClient() as any
  const { data: m } = await db.from('members').select('id').eq('supabase_auth_id', user.id).maybeSingle()
  if (!m) return NextResponse.json({ family_members: [], members: [], total: 0 })
  const { data, error } = await db
    .from('family_members')
    .select('id, full_name, email, phone, relationship, supabase_auth_id')
    .eq('member_id', m.id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  const list = (data ?? [])
    .filter((f: any) => f.relationship !== 'self' && f.supabase_auth_id !== user.id)
    .map((f: any) => ({ id: f.id, full_name: f.full_name || f.email || 'Family member', name: f.full_name || f.email || 'Family member', email: f.email, relationship: f.relationship }))
  return NextResponse.json({ family_members: list, members: list, total: list.length })
}
