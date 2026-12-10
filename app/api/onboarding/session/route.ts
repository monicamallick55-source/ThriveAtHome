// Creates the live-onboarding session when the member opens the Quinn path.
import { NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function POST() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const admin = createAdminClient() as any
  const { data: fm } = await admin
    .from('family_members').select('id').eq('supabase_auth_id', user.id).maybeSingle()

  const session_id = randomUUID()
  const { error } = await admin
    .from('onboarding_sessions').insert({ session_id, family_member_id: fm?.id ?? null })
  if (error) {
    console.error('[onboarding/session] insert failed:', error)
    return NextResponse.json({ error: 'Could not start session' }, { status: 500 })
  }
  return NextResponse.json({ session_id })
}
