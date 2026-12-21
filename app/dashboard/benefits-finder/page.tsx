export const dynamic = 'force-dynamic'
import { requireAuth } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import ClientPage from './ClientPage'

export const metadata = { title: 'Benefits Finder — ThriveAtHome' }

export default async function BenefitsFinderPage() {
  await requireAuth()
  const db = createAdminClient() as any
  const { data, error } = await db
    .from('benefit_programs')
    .select('id, slug, name, category, summary, who_for, how_to_apply, url, phone, last_reviewed')
    .eq('is_active', true)
    .order('sort_order')
    .order('name')
  if (error) console.error('[benefits-finder] load failed:', error.message)
  return <ClientPage programs={data ?? []} />
}
