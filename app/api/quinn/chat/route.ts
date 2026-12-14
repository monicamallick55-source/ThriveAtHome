import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

const TYPES = ['transport', 'meals', 'home_service', 'telehealth', 'tech_help', 'companionship', 'legal_financial', 'roadside']

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const key = process.env.ANTHROPIC_API_KEY
  if (!key) return NextResponse.json({ error: 'Chat is not available right now.' }, { status: 503 })

  const body = await req.json().catch(() => null)
  const raw = Array.isArray(body?.messages) ? body.messages : []
  const messages = raw
    .filter((m: any) => (m?.role === 'user' || m?.role === 'assistant') && typeof m?.content === 'string' && m.content.trim())
    .slice(-12)
    .map((m: any) => ({ role: m.role, content: String(m.content).slice(0, 600) }))
  if (!messages.length || messages[0].role !== 'user') return NextResponse.json({ error: 'Bad request' }, { status: 400 })

  const db = createAdminClient() as any
  const { data: member } = await db.from('members').select('preferred_name, full_name, plan_tier').eq('supabase_auth_id', user.id).maybeSingle()
  let plan: string = member?.plan_tier ?? 'basics'
  const { data: sub } = await db.from('member_subscriptions').select('plan_tier').eq('auth_user_id', user.id).maybeSingle()
  if (sub?.plan_tier) plan = sub.plan_tier
  const canBook = plan === 'complete' || plan === 'premier'
  const first = String(member?.preferred_name || member?.full_name || '').split(' ')[0] || 'there'

  const nowPacific = new Date().toLocaleString('sv-SE', { timeZone: 'America/Los_Angeles' }).replace(' ', 'T').slice(0, 16)
  const nowLong = new Date().toLocaleString('en-US', { timeZone: 'America/Los_Angeles', dateStyle: 'full', timeStyle: 'short' })

  const system = `You are Quinn, a warm, patient AI assistant for ThriveAtHome, helping ${first}, an older adult. Always be clear that you are an AI if asked. Use short, plain sentences and a kind tone. Ask ONE question at a time. Right now it is ${nowLong} (Pacific time).

You can help the member ask for services: ${TYPES.join(', ')} (transport means a ride; companionship means a friendly visit or call; home_service means repairs or household help).
${canBook
  ? `When you know the service type, the date and time, and for a ride the pickup address and destination, call the propose_service_request tool. The member then sees a card and confirms it themselves, so never say a request has been made, booked or sent. You may say "I've put this together for you to check." Morning means 09:00, afternoon 14:00, evening 18:00. If the day or time is missing, ask for it.`
  : `This member is on the Basic plan, where requesting services is included in the Complete plan. Be kind about it: explain they can browse local partners and resources under Explore on their dashboard, call (650) 760-9680, or upgrade from the dashboard. Do not offer to submit requests.`}

Rules: if someone describes an emergency, a fall with injury, chest pain, or feeling unsafe, tell them to call 911 right away. Do not give medical, legal or financial advice. Never invent prices, availability, or arrival times; say the care team will confirm the details. For anything else, offer the support number (650) 760-9680. Keep every reply under 70 words.`

  const tools = canBook ? [{
    name: 'propose_service_request',
    description: 'Show the member a confirmation card for a service request. Use only when all needed details are known.',
    input_schema: {
      type: 'object',
      properties: {
        service_type: { type: 'string', enum: TYPES },
        summary: { type: 'string', description: 'One clear sentence describing the request in plain words' },
        requested_for: { type: 'string', description: 'Local Pacific date and time, format YYYY-MM-DDTHH:mm, in the future' },
        pickup_address: { type: 'string', description: 'Rides only' },
        destination: { type: 'string', description: 'Rides only' },
        details: { type: 'string', description: 'Any other helpful detail' },
      },
      required: ['service_type', 'summary', 'requested_for'],
    },
  }] : undefined

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 400, system, messages, ...(tools ? { tools } : {}) }),
    })
    if (!r.ok) return NextResponse.json({ error: 'Quinn is unavailable right now. Please call (650) 760-9680.' }, { status: 502 })
    const j = await r.json()
    const blocks: any[] = Array.isArray(j?.content) ? j.content : []
    let reply = blocks.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim()
    let proposal: any = null
    const tu = blocks.find((b) => b.type === 'tool_use' && b.name === 'propose_service_request')
    if (tu && canBook) {
      const p = tu.input || {}
      const okType = TYPES.includes(p.service_type)
      const okWhen = typeof p.requested_for === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(p.requested_for) && p.requested_for > nowPacific
      const rideOk = p.service_type !== 'transport' || (p.pickup_address && p.destination)
      if (okType && okWhen && rideOk && typeof p.summary === 'string') {
        proposal = {
          service_type: p.service_type, summary: p.summary.slice(0, 300), requested_for: p.requested_for,
          pickup_address: typeof p.pickup_address === 'string' ? p.pickup_address.slice(0, 200) : undefined,
          destination: typeof p.destination === 'string' ? p.destination.slice(0, 200) : undefined,
          details: typeof p.details === 'string' ? p.details.slice(0, 300) : undefined,
        }
        if (!reply) reply = "I've put this together for you to check."
      } else if (!reply) {
        reply = 'Could you tell me the day and time you need this, and any address I should know about?'
      }
    }
    if (!reply) reply = 'I did not catch that. Could you say it another way?'
    return NextResponse.json({ reply, proposal, canBook })
  } catch {
    return NextResponse.json({ error: 'Quinn is unavailable right now. Please call (650) 760-9680.' }, { status: 502 })
  }
}
