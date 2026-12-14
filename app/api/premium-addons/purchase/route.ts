import { NextResponse } from 'next/server'

// Add-ons are not for sale yet. The original Stripe checkout implementation
// is in git history and can be restored when add-ons launch.
export async function POST() {
  return NextResponse.json({ error: 'Add-ons are not available yet.' }, { status: 503 })
}
