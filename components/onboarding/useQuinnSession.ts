'use client'
import { useEffect, useRef, useState } from 'react'
import type { OnboardingFormData } from './types'

type Row = Record<string, unknown>

function normalizeDob(raw: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw
  const d = new Date(raw)
  if (isNaN(d.getTime())) return raw
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

const EXTRA_KEYS = [
  'emergency_contact_1_rel', 'lives_alone', 'preferred_language', 'preferred_call_time',
  'aria_call_opt_in', 'check_in_frequency', 'topics_enjoy', 'topics_avoid',
  'doctor_name', 'doctor_phone',
]

function diff(row: Row, prev: Row): Partial<OnboardingFormData> {
  const out: Partial<OnboardingFormData> = {}
  const ch = (k: string) => {
    const v = row[k]
    return v !== undefined && v !== null && v !== '' && v !== prev[k]
  }
  if (ch('first_name') || ch('last_name')) {
    out.full_name = [row.first_name, row.last_name].filter(Boolean).join(' ')
  }
  if (ch('preferred_name')) out.preferred_name = String(row.preferred_name)
  if (ch('dob')) out.date_of_birth = normalizeDob(String(row.dob))
  if (ch('phone')) out.phone_number = String(row.phone)
  if (ch('emergency_contact_name')) out.emergency_contact_1_name = String(row.emergency_contact_name)
  if (ch('emergency_contact_phone')) out.emergency_contact_1_phone = String(row.emergency_contact_phone)
  if (ch('address')) out.address = String(row.address)
  if (ch('medications')) out.medications = String(row.medications)
  if (ch('conditions')) out.health_conditions = String(row.conditions)
    const ex = (row.extra && typeof row.extra === 'object' ? row.extra : {}) as Row
    const pe = (prev.extra && typeof prev.extra === 'object' ? prev.extra : {}) as Row
    for (const k of EXTRA_KEYS) {
      const v = ex[k]
      if (v !== undefined && v !== null && v !== '' && v !== pe[k]) (out as Record<string, unknown>)[k] = String(v)
    }
  return out
}

export function useQuinnSession(
  active: boolean,
  onFields: (patch: Partial<OnboardingFormData>) => void,
  onReady: () => void,
) {
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const cb = useRef({ onFields, onReady })
  cb.current = { onFields, onReady }

  useEffect(() => {
    if (!active) return
    let es: EventSource | null = null
    let cancelled = false
    let fired = false
    let seen: Row = {}

    const handle = (payload: Row) => {
      const inner = payload.data && typeof payload.data === 'object' ? (payload.data as Row) : payload
      const patch = diff(inner, seen)
      seen = { ...seen, ...inner }
      if (Object.keys(patch).length) cb.current.onFields(patch)
      const status = (inner.status ?? payload.status) as string | undefined
      if (status === 'ready_to_submit' && !fired) {
        fired = true
        setTimeout(() => cb.current.onReady(), 800)
      }
    }

    ;(async () => {
      try {
        const res = await fetch('/api/onboarding/session', { method: 'POST' })
        if (!res.ok) throw new Error('session')
        const { session_id } = (await res.json()) as { session_id: string }
        if (cancelled) return
        setSessionId(session_id)
        es = new EventSource(`/api/onboarding/events?session=${session_id}`)
        for (const ev of ['snapshot', 'field_update', 'status']) {
          es.addEventListener(ev, (e) => {
            try { handle(JSON.parse((e as MessageEvent).data) as Row) } catch { /* ignore */ }
          })
        }
      } catch {
        if (!cancelled) setError('Could not start the live form.')
      }
    })()

    return () => { cancelled = true; es?.close() }
  }, [active])

  return { sessionId, error }
}
