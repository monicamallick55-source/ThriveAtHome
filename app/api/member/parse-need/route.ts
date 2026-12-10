import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'

const TYPES = ['transport', 'meals', 'home_service', 'telehealth', 'tech_help', 'companionship', 'legal_financial', 'roadside']

export async function POST(req: NextRequest) {
  try {
    const u = await getCurrentUser()
    if (!u?.id) throw new Error('no user')
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const body = await req.json().catch(() => null)
  const text = String(body?.text ?? '').trim().slice(0, 600)
  if (!text) return NextResponse.json({ error: 'text required' }, { status: 400 })
  const key = process.env.ANTHROPIC_API_KEY
  if (!key) return NextResponse.json({ error: 'AI not configured' }, { status: 503 })

  const now = new Date().toLocaleString('en-US', { timeZone: 'America/Los_Angeles', dateStyle: 'full', timeStyle: 'short' })
  const system = `You turn a senior's request for help into a service request. Right now it is ${now} (Pacific time). Reply with JSON only, no other text: {"service_type": one of ${TYPES.join(', ')}, "description": a short clear sentence in plain words, "requested_for": local date and time as YYYY-MM-DDTHH:mm in the future, or null if no day or time was mentioned}. Morning means 09:00, afternoon 14:00, evening 18:00.`

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 300, system, messages: [{ role: 'user', content: text }] }),
    })
    if (!r.ok) return NextResponse.json({ error: 'AI unavailable' }, { status: 502 })
    const j = await r.json()
    const raw: string = j?.content?.[0]?.text ?? ''
    const parsed = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1))
    const when = typeof parsed.requested_for === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(parsed.requested_for) ? parsed.requested_for : null
    return NextResponse.json({
      service_type: TYPES.includes(parsed.service_type) ? parsed.service_type : null,
      description: typeof parsed.description === 'string' ? parsed.description : null,
      requested_for: when,
    })
  } catch {
    return NextResponse.json({ error: 'Could not read request' }, { status: 502 })
  }
}
