'use client'
import { useState } from 'react'

export default function AriaBriefCard({ memberId, memberName }: { memberId: string; memberName: string }) {
  const [brief, setBrief] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [shown, setShown] = useState(false)

  const loadBrief = async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/buddy/brief?memberId=${memberId}`)
      const data = await res.json()
      setBrief(data.briefText)
      setShown(true)
    } catch {
      setBrief('Unable to load brief right now. Trust your instincts — you know them well.')
      setShown(true)
    } finally {
      setLoading(false)
    }
  }

  if (!shown) {
    return (
      <button onClick={loadBrief} disabled={loading}
        className="flex items-center gap-2 px-4 py-2 bg-[#2A9D8F] text-white rounded-lg text-sm font-medium hover:bg-[#248a7e] disabled:opacity-50 transition">
        <span>{loading ? '⏳' : '🌟'}</span>
        {loading ? 'Loading brief…' : `Prepare for call with ${memberName}`}
      </button>
    )
  }

  return (
    <div className="p-4 bg-[#E8F5F4] border border-[#BFE3DE] rounded-xl">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-[#1A7A6A]">🌟</span>
        <span className="text-sm font-semibold text-[#13665A]">Before you call {memberName}</span>
      </div>
      <p className="text-sm text-[#13665A] leading-relaxed">{brief}</p>
      <p className="text-xs text-[#1A7A6A] mt-2">From Aria's recent check-ins · Just for you</p>
    </div>
  )
}
