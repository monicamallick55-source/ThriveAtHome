import { createAdminClient } from '@/lib/supabase/admin'

export interface AssignedNavigator { id: string; full_name: string }

/**
 * Returns the member's primary care navigator. If none is assigned yet, assigns the
 * active navigator with the fewest members (respecting caseload_limit) and returns it.
 * Never throws: on any problem it logs and returns null so the dashboard still loads.
 */
export async function getOrAssignNavigator(memberId: string): Promise<AssignedNavigator | null> {
  try {
    const db = createAdminClient() as any
    const existing = await db.from('navigator_assignments')
      .select('navigator_id')
      .eq('member_id', memberId)
      .order('is_primary', { ascending: false })
      .order('assigned_at', { ascending: true })
      .limit(1)
      .maybeSingle()
    let navigatorId: string | null = existing.data?.navigator_id ?? null

    if (!navigatorId) {
      const { data: navs } = await db.from('care_navigators').select('id, caseload_limit').eq('is_active', true)
      if (!navs || navs.length === 0) return null
      const { data: rows } = await db.from('navigator_assignments').select('navigator_id')
      const load: Record<string, number> = {}
      for (const r of rows ?? []) load[r.navigator_id] = (load[r.navigator_id] ?? 0) + 1
      const open = navs.filter((n: any) => (load[n.id] ?? 0) < (n.caseload_limit ?? Number.MAX_SAFE_INTEGER))
      const pool = open.length > 0 ? open : navs
      pool.sort((a: any, b: any) => (load[a.id] ?? 0) - (load[b.id] ?? 0))
      navigatorId = pool[0].id
      const ins = await db.from('navigator_assignments').insert({
        member_id: memberId, navigator_id: navigatorId, assigned_at: new Date().toISOString(), is_primary: true,
      })
      if (ins.error) { console.error('[navigator] assignment failed:', ins.error.message); return null }
    }

    const { data: nav } = await db.from('care_navigators').select('id, full_name').eq('id', navigatorId).maybeSingle()
    return nav ?? null
  } catch (e) {
    console.error('[navigator] getOrAssignNavigator failed:', e)
    return null
  }
}
