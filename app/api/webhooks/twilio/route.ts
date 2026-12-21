import { NextRequest, NextResponse } from 'next/server'
import { createHmac, timingSafeEqual } from 'crypto'
import { createAdminClient } from '@/lib/supabase/admin'

export const runtime = 'nodejs'

// Twilio must be pointed at exactly this address (with www; Twilio does not follow redirects).
const PUBLIC_URL = 'https://www.thriveathome.app/api/webhooks/twilio'

const STOP_WORDS = new Set(['STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT'])
const START_WORDS = new Set(['START', 'YES', 'UNSTOP'])

const HELP_TEXT = 'ThriveAtHome: For help call (650) 760-9680 or email care@thriveathome.app. Reply STOP to opt out of texts.'
const STOP_TEXT = 'ThriveAtHome: You are unsubscribed and will not get more texts. Reply START to turn texts back on.'
const START_TEXT = 'ThriveAtHome: Texts are back on. Message frequency varies. Reply STOP to opt out, HELP for help.'

const xml = (message?: string) =>
  new NextResponse(
    `<?xml version="1.0" encoding="UTF-8"?><Response>${message ? `<Message>${message}</Message>` : ''}</Response>`,
    { headers: { 'Content-Type': 'text/xml' } },
  )

// Twilio signs each request: base64(HMAC-SHA1(authToken, url + each param name and value, sorted by name)).
function validSignature(authToken: string, params: Record<string, string>, header: string | null) {
  if (!header) return false
  const data = PUBLIC_URL + Object.keys(params).sort().map(k => k + params[k]).join('')
  const expected = createHmac('sha1', authToken).update(data, 'utf8').digest('base64')
  const a = Buffer.from(expected), b = Buffer.from(header)
  return a.length === b.length && timingSafeEqual(a, b)
}

const last10 = (v: unknown) => String(v ?? '').replace(/\D/g, '').slice(-10)

async function setOptIn(from: string, optedIn: boolean) {
  const key = last10(from)
  if (key.length < 10) return
  const db = createAdminClient() as any
  const stamp = optedIn ? new Date().toISOString() : null
  const tables: Array<[string, string]> = [['family_members', 'phone'], ['members', 'phone_number']]
  for (const [table, col] of tables) {
    try {
      const { data, error } = await db.from(table).select(`id, ${col}`).not(col, 'is', null)
      if (error) { console.error(`[twilio] ${table} lookup failed:`, error.message); continue }
      const ids = (data ?? []).filter((r: any) => last10(r[col]) === key).map((r: any) => r.id)
      if (ids.length === 0) continue
      const { error: uErr } = await db.from(table).update({ sms_opted_in: optedIn, sms_opted_in_at: stamp }).in('id', ids)
      if (uErr) console.error(`[twilio] ${table} update failed:`, uErr.message)
    } catch (e) {
      console.error(`[twilio] ${table} error:`, e)
    }
  }
}

export async function POST(req: NextRequest) {
  const token = process.env.TWILIO_AUTH_TOKEN
  if (!token) return NextResponse.json({ error: 'Not configured' }, { status: 503 })

  const form = await req.formData()
  const params: Record<string, string> = {}
  form.forEach((v, k) => { if (typeof v === 'string') params[k] = v })

  if (!validSignature(token, params, req.headers.get('x-twilio-signature'))) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 403 })
  }

  const word = String(params.Body ?? '').trim().toUpperCase()
  if (STOP_WORDS.has(word)) { await setOptIn(params.From, false); return xml(STOP_TEXT) }
  if (START_WORDS.has(word)) { await setOptIn(params.From, true); return xml(START_TEXT) }
  if (word === 'HELP' || word === 'INFO') return xml(HELP_TEXT)
  return xml()
}

export async function GET() {
  return NextResponse.json({ ok: true, service: 'twilio-webhook' })
}
