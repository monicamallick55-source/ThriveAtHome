import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getFamilyMemberByAuthId } from '@/lib/data/family'

// Members who opted in to the member directory can be messaged.
export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })

  const db = createAdminClient() as any
  let myId: string | null = null
  const { data: m } = await db.from('members').select('id').eq('supabase_auth_id', user.id).maybeSingle()
  if (m) myId = m.id
  else {
    const { data: fm } = await getFamilyMemberByAuthId(user.id)
    myId = fm?.member_id ?? null
  }
  if (!myId) return NextResponse.json({ error: 'No member' }, { status: 403 })

  const q = (req.nextUrl.searchParams.get('q') || '').trim().slice(0, 60).replace(/[%,()]/g, '')
  let query = db
    .from('members')
    .select('id, full_name, preferred_name, directory_bio')
    .eq('directory_opt_in', true)
    .neq('id', myId)
    .limit(50)
  if (q) query = query.or(`full_name.ilike.%${q}%,preferred_name.ilike.%${q}%`)
  const { data, error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const contacts = (data ?? []).map((r: any) => ({
    id: r.id,
    name: r.preferred_name || r.full_name || 'Member',
    bio: r.directory_bio || null,
  }))
  return NextResponse.json({ contacts })
}
