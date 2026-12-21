'use client'
import { useMemo, useState } from 'react'

interface Program {
  id: string
  slug: string
  name: string
  category: string
  summary: string
  who_for: string | null
  how_to_apply: string | null
  url: string
  phone: string | null
  last_reviewed: string | null
}

const LABELS: Record<string, string> = {
  health: 'Health', food: 'Food', energy: 'Energy', income: 'Income', housing: 'Housing', care: 'Care and help', work: 'Work',
}

export default function ClientPage({ programs }: { programs: Program[] }) {
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const categories = useMemo(() => Array.from(new Set(programs.map(p => p.category))), [programs])
  const shown = programs.filter(p => {
    if (filter !== 'all' && p.category !== filter) return false
    const q = query.trim().toLowerCase()
    return !q || `${p.name} ${p.summary} ${p.who_for ?? ''}`.toLowerCase().includes(q)
  })

  return (
    <main className="max-w-3xl mx-auto px-4 py-8 pb-28">
      <h1 className="text-2xl font-bold text-[#1B3A6B] mb-1">Benefits Finder</h1>
      <p className="text-gray-600 mb-4">Programs that may help with health costs, food, energy, housing and more. Tap a program to see who it is for and how to apply.</p>

      <div className="bg-[#E8F5F4] rounded-xl p-4 mb-5 text-[15px] text-[#13665A]">
        Not sure where to start? Answer a few questions with the free{' '}
        <a className="underline font-semibold" href="https://www.benefitscheckup.org" target="_blank" rel="noopener noreferrer">BenefitsCheckUp</a>{' '}
        screening, or call 1-800-794-6559. You can also call us at <a className="underline font-semibold" href="tel:+16507609680">(650) 760-9680</a> and we will help you.
      </div>

      <input
        type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search programs"
        aria-label="Search programs" className="w-full border border-gray-200 rounded-lg px-4 py-3 mb-4 text-base"
      />

      <div className="flex gap-2 mb-6 flex-wrap">
        {['all', ...categories].map(c => (
          <button key={c} onClick={() => setFilter(c)}
            className={`px-4 py-2 rounded-full text-sm font-medium ${filter === c ? 'bg-[#1B3A6B] text-white' : 'bg-gray-100 text-gray-700'}`}>
            {c === 'all' ? 'All' : (LABELS[c] ?? c)}
          </button>
        ))}
      </div>

      {programs.length === 0 && (
        <div className="border border-gray-200 rounded-lg p-4 text-gray-700">
          We could not load the program list right now. Please try again, or use the free{' '}
          <a className="underline text-[#1B3A6B]" href="https://www.benefits.gov/benefit-finder" target="_blank" rel="noopener noreferrer">Benefits.gov Benefit Finder</a>.
        </div>
      )}

      <div className="space-y-3">
        {shown.map(p => (
          <article key={p.id} className="border border-gray-200 rounded-xl p-4 bg-white">
            <h2 className="font-semibold text-lg text-[#1B3A6B]">{p.name}</h2>
            <p className="text-gray-700 mt-1">{p.summary}</p>
            {p.who_for && <p className="text-sm text-gray-600 mt-2"><strong>Who it is for:</strong> {p.who_for}</p>}
            {p.how_to_apply && <p className="text-sm text-gray-600 mt-1"><strong>How to apply:</strong> {p.how_to_apply}</p>}
            <div className="flex flex-wrap gap-4 mt-3 text-sm">
              <a className="text-[#1A7A6A] font-semibold underline" href={p.url} target="_blank" rel="noopener noreferrer">Official website</a>
              {p.phone && <span className="text-gray-700">{p.phone}</span>}
            </div>
          </article>
        ))}
        {programs.length > 0 && shown.length === 0 && <p className="text-gray-600">No programs match. Try a different search.</p>}
      </div>

      <p className="text-xs text-gray-500 mt-8">
        This is general information, not an eligibility decision. Income limits and rules vary by state and change each year, so please confirm on the official website. Listings last reviewed {programs[0]?.last_reviewed ?? 'recently'}.
      </p>
    </main>
  )
}
