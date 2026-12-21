// Automatic volunteer matching. Pure functions, no database calls.

export type VolunteerRow = Record<string, any>
export type RequestRow = {
  need_type?: string | null
  preferred_date?: string | null
  urgency?: string | null
  member?: { lat?: number | null; lng?: number | null; zip_code?: string | null; preferred_language?: string | null } | null
}
export type MatchResult = { volunteer: VolunteerRow; score: number; reasons: string[] }

export function toList(v: unknown): string[] {
  if (v == null) return []
  if (Array.isArray(v)) return v.map(x => String(x).trim().toLowerCase()).filter(Boolean)
  if (typeof v === 'string') {
    const t = v.trim()
    if (t.startsWith('[')) { try { return toList(JSON.parse(t)) } catch { /* fall through */ } }
    return t.replace(/[{}"]/g, '').split(/[,;|]/).map(x => x.trim().toLowerCase()).filter(Boolean)
  }
  if (typeof v === 'object') return Object.keys(v as object).filter(k => (v as any)[k]).map(k => k.toLowerCase())
  return []
}

export function milesBetween(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = (d: number) => (d * Math.PI) / 180
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2
  return 3958.8 * 2 * Math.asin(Math.sqrt(a))
}

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

export function scoreVolunteer(v: VolunteerRow, r: RequestRow, maxMiles = 25): MatchResult | null {
  if (String(v.status ?? '').toLowerCase() !== 'active') return null
  if (['failed', 'rejected', 'denied'].includes(String(v.background_check_status ?? '').toLowerCase())) return null
  const cap = Number(v.max_assignments ?? 0)
  const used = Number(v.active_assignment_count ?? 0)
  if (cap > 0 && used >= cap) return null

  let score = 0
  const reasons: string[] = []

  // What they can do (40)
  const need = String(r.need_type ?? '').trim().toLowerCase()
  const can = [...toList(v.service_types), ...toList(v.skills)]
  if (need && can.some(c => c === need || c.includes(need) || need.includes(c))) { score += 40; reasons.push(`Offers ${need}`) }
  else if (!need) { score += 15 }
  else return null

  // Where they are (30)
  const m = r.member
  if (m?.lat != null && m?.lng != null && v.lat != null && v.lng != null) {
    const mi = milesBetween(Number(m.lat), Number(m.lng), Number(v.lat), Number(v.lng))
    if (mi > maxMiles) return null
    score += Math.round(30 * (1 - mi / maxMiles)); reasons.push(`${mi.toFixed(1)} miles away`)
  } else if (m?.zip_code && v.zip_code) {
    const a = String(m.zip_code).slice(0, 5), b = String(v.zip_code).slice(0, 5)
    if (a === b) { score += 30; reasons.push('Same ZIP code') }
    else if (a.slice(0, 3) === b.slice(0, 3)) { score += 15; reasons.push('Nearby ZIP code') }
    else return null
  } else { score += 5 }

  // When they are free (20)
  const days = toList(v.availability_days)
  if (r.preferred_date) {
    const d = new Date(r.preferred_date)
    if (!isNaN(d.getTime())) {
      const name = DAYS[d.getUTCDay()]
      if (days.length === 0) score += 8
      else if (days.some(x => x === name || x === name.slice(0, 3) || x === String(d.getUTCDay()))) { score += 20; reasons.push(`Free on ${name}s`) }
      else score += 0
    }
  } else score += 10

  // Language and spare capacity (10)
  const lang = String(m?.preferred_language ?? '').trim().toLowerCase()
  const vl = toList(v.languages)
  if (lang && lang !== 'english' && vl.includes(lang)) { score += 6; reasons.push(`Speaks ${lang}`) }
  if (cap > 0) score += Math.round(4 * (1 - used / cap))
  else score += 2

  return { volunteer: v, score, reasons }
}

export function rankVolunteers(volunteers: VolunteerRow[], r: RequestRow, minScore = 40, top = 3): MatchResult[] {
  return volunteers
    .map(v => scoreVolunteer(v, r))
    .filter((x): x is MatchResult => !!x && x.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, top)
}
