import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

// Resolve the signed-in person to a member id (the member, or a family member linked to one).
async function whoAmI() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const db = createAdminClient() as any
  const { data: m } = await db.from('members').select('id').eq('supabase_auth_id', user.id).maybeSingle()
  let memberId: string | null = m?.id ?? null
  let role = 'member'
  if (!memberId) {
    const { data: fm } = await db.from('family_members').select('member_id').eq('supabase_auth_id', user.id).maybeSingle()
    memberId = fm?.member_id ?? null
    role = 'family'
  }
  return { user, db, memberId, role }
}

export async function GET() {
  const me = await whoAmI()
  if (!me) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  if (!me.memberId) return NextResponse.json({ tasks: [] })
  const { data, error } = await me.db
    .from('navigator_tasks')
    .select('id, created_at, task_type, title, description, status, completed')
    .eq('member_id', me.memberId)
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ tasks: data ?? [] })
}

export async function POST(req: NextRequest) {
  const me = await whoAmI()
  if (!me) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  if (!me.memberId) return NextResponse.json({ error: 'No member account found.' }, { status: 404 })

  const body = (await req.json().catch(() => ({}))) as Record<string, any>
  const taskType = String(body.task_type ?? body.taskType ?? body.type ?? body.advisor_type ?? body.category ?? 'member_request').slice(0, 80)
  const title = String(body.title ?? body.subject ?? taskType.replace(/_/g, ' ')).slice(0, 200)
  const description = String(body.description ?? body.body ?? body.notes ?? body.message ?? title).slice(0, 4000)

  const row: Record<string, unknown> = {
    member_id: me.memberId,
    task_type: taskType,
    title,
    description,
    category: body.category ? String(body.category).slice(0, 80) : null,
    source: 'member_request',
    status: 'pending',
    caller_role: me.role,
    metadata: body,
  }
  const prio = String(body.priority ?? 'medium').toLowerCase()
  row.priority = ['low', 'medium', 'high', 'critical'].includes(prio) ? prio : (prio === 'urgent' ? 'critical' : 'medium')

  const { data, error } = await me.db.from('navigator_tasks').insert(row).select('id').single()
  if (error) {
    console.error('[navigator-tasks] insert failed:', error.message)
    return NextResponse.json({ error: 'Could not send your request: ' + error.message }, { status: 500 })
  }
  return NextResponse.json({ ok: true, success: true, id: data.id }, { status: 201 })
}
