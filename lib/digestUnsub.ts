import { createHmac, timingSafeEqual } from 'crypto'

// One-click unsubscribe for the weekly family digest.
// The link carries the family member's id and a signature made with UNSUBSCRIBE_SECRET,
// so nobody can unsubscribe someone else by guessing ids. If the secret is not set, no link is offered.
const SITE = 'https://www.thriveathome.app'

function sign(id: string): string | null {
  const secret = process.env.UNSUBSCRIBE_SECRET
  if (!secret) return null
  return createHmac('sha256', secret).update('digest:' + id).digest('hex')
}

export function unsubUrl(id: string): string | null {
  const t = sign(id)
  return t ? `${SITE}/api/family/digest-unsubscribe?f=${encodeURIComponent(id)}&t=${t}` : null
}

export function tokenOk(id: string, token: string): boolean {
  const expected = sign(id)
  if (!expected || !token || expected.length !== token.length) return false
  return timingSafeEqual(Buffer.from(expected), Buffer.from(token))
}

export function digestFooter(memberName: string, familyId: string): string {
  const url = unsubUrl(familyId)
  const stop = url ? `<a href="${url}">Stop these emails</a>, or call` : 'To stop these emails, call'
  return `<hr><p style="font-size:13px;color:#555">You are getting this because ${memberName} and family chose to share weekly check-in summaries. ${stop} us at (650) 760-9680.</p>`
}
