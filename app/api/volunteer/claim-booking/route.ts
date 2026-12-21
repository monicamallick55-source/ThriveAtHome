import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { getVolunteerByAuthId } from '@/lib/data/volunteers'
import { createAdminClient } from '@/lib/supabase/admin'

export async function POST(req: NextRequest) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })

  const { data: volunteer, error: volError } = await getVolunteerByAuthId(user.id)
  if (volError || !volunteer || volunteer.status !== 'active') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = await req.json().catch(() => null)
  const bookingId = body?.booking_id ?? body?.id
  if (!bookingId) return NextResponse.json({ error: 'booking_id is required' }, { status: 400 })

  const db = createAdminClient() as any

  const { data: booking } = await db.from('service_bookings')
    .select('id, status, volunteer_id, booking_details')
    .eq('id', bookingId).maybeSingle()
  if (!booking || booking.status !== 'requested' || booking.volunteer_id) {
    return NextResponse.json({ error: 'Booking not found or already claimed' }, { status: 404 })
  }
  const details = booking.booking_details ?? {}
  if (details.urgency === 'urgent' || details.sub_type === 'other_roadside') {
    return NextResponse.json({ error: 'Urgent requests are assigned by a navigator' }, { status: 403 })
  }

  // First to claim wins: only updates if still unclaimed
  const { data, error } = await db.from('service_bookings')
    .update({ volunteer_id: volunteer.id, confirmed_at: new Date().toISOString() })
    .eq('id', bookingId).eq('status', 'requested').is('volunteer_id', null)
    .select('id, volunteer_id, status').maybeSingle()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'Booking not found or already claimed' }, { status: 404 })
  return NextResponse.json({ data })
}
