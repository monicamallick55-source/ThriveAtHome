import { createHmac, timingSafeEqual } from 'crypto'

// Retell signs each webhook with your Retell API key (one with the "webhook" badge).
// Header format: "v=<unix ms timestamp>,d=<hex digest>", digest = HMAC-SHA256(key, rawBody + timestamp).
// Requests older than 5 minutes are rejected. Without any key configured, everything is rejected.
export function verifyRetellSignature(rawBody: string, signature: string | null): { ok: boolean; reason?: string } {
  const keys = [process.env.RETELL_API_KEY, process.env.RETELL_WEBHOOK_SECRET].filter((k): k is string => !!k)
  if (keys.length === 0) return { ok: false, reason: 'no Retell key configured' }
  if (!signature) return { ok: false, reason: 'missing x-retell-signature header' }
  const m = /^v=(\d+),d=(.*)$/.exec(signature.trim())
  if (!m) return { ok: false, reason: 'unrecognised signature format' }
  const timestamp = m[1]
  const digest = m[2]
  if (Math.abs(Date.now() - Number(timestamp)) > 5 * 60 * 1000) return { ok: false, reason: 'signature too old' }
  const given = Buffer.from(digest, 'utf8')
  for (const key of keys) {
    const expected = Buffer.from(createHmac('sha256', key).update(rawBody + timestamp).digest('hex'), 'utf8')
    if (expected.length === given.length && timingSafeEqual(expected, given)) return { ok: true }
  }
  return { ok: false, reason: 'signature mismatch' }
}
