'use client'
import { useEffect, useState } from 'react'

/** Returns the signed-in user's plan ('basics' | 'complete' | null while loading or unpaid). */
export function usePlanTier(): string | null {
  const [plan, setPlan] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    fetch('/api/me/plan')
      .then((r) => r.json())
      .then((j) => { if (alive) setPlan(j.plan ?? null) })
      .catch(() => {})
    return () => { alive = false }
  }, [])
  return plan
}
