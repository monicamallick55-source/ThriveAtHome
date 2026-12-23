// One-click unsubscribe from the weekly family digest.
// GET shows a confirmation button (so email scanners that open links cannot unsubscribe anyone).
// POST turns the digest off for that family member.
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { tokenOk } from '@/lib/digestUnsub'

export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-fA-F-]{36}$/
const HEX = /^[0-9a-f]{64}$/

function page(title: string, body: string, status = 200) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head><body style="font-family:system-ui,sans-serif;max-width:480px;margin:48px auto;padding:0 20px;color:#1B3A6B"><h1 style="font-size:24px">${title}</h1>${body}<p style="margin-top:32px;font-size:14px;color:#555">ThriveAtHome care line: (650) 760-9680</p></body></html>`
  return new NextResponse(html, { status, headers: { 'content-type': 'text/html; charset=utf-8' } })
}

function valid(f: string | null, t: string | null): f is string {
  return !!f && !!t && UUID.test(f) && HEX.test(t) && tokenOk(f, t)
}

export async function GET(req: NextRequest) {
  const f = req.nextUrl.searchParams.get('f')
  const t = req.nextUrl.searchParams.get('t')
  if (!valid(f, t)) return page('This link is not valid', '<p>Please call us and we will take care of it.</p>', 400)
  return page('Stop weekly emails?',
    `<p>You will no longer get the weekly check-in summary by email.</p><form method="post"><input type="hidden" name="f" value="${f}"><input type="hidden" name="t" value="${t}"><button type="submit" style="font-size:18px;padding:12px 24px;border-radius:10px;border:2px solid #1B3A6B;background:#1B3A6B;color:#fff">Stop weekly emails</button></form>`)
}

export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null)
  const f = form ? String(form.get('f') ?? '') : null
  const t = form ? String(form.get('t') ?? '') : null
  if (!valid(f, t)) return page('This link is not valid', '<p>Please call us and we will take care of it.</p>', 400)
  const db = createAdminClient() as any
  const { error } = await db.from('family_members').update({ notify_checkin_summary: false }).eq('id', f)
  if (error) { console.error('[digest-unsubscribe]', error.message); return page('Something went wrong', '<p>Please call us and we will take care of it.</p>', 500) }
  return page('You are unsubscribed', '<p>You will not get the weekly check-in email any more. You can ask us to turn it back on any time.</p>')
}
