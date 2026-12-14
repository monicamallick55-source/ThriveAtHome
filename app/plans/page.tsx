// app/plans/page.tsx — Public plan comparison (two plans: Basic, Complete)
import Link from 'next/link'

const PLANS = [
  {
    tier: 'basic',
    name: 'Basic',
    price: '$39',
    annual: '$421',
    blurb: 'Everyday support, community and family connection.',
    seats: '3 family seats',
    features: [
      'Aria check-in calls',
      'Quinn, available by phone at (650) 760-9680',
      'Family portal for up to 3 family members',
      'Community, groups and events',
      'Browse the services marketplace',
      'Home safety checklist and guidance',
      'Messages with other members',
      'Benefits and fraud-protection guides',
    ],
    highlight: false,
  },
  {
    tier: 'complete',
    name: 'Complete',
    price: '$79',
    annual: '$853',
    blurb: 'Everything in Basic, plus hands-on help when you need it.',
    seats: '8 family seats',
    features: [
      'Everything in Basic',
      'Request rides, meals, home help, telehealth and more through Quinn or your dashboard',
      'A care team follows up on every request',
      'A matched human buddy',
      'Family portal for up to 8 family members',
    ],
    highlight: true,
  },
]

export default function PlansPage() {
  return (
    <main className="max-w-4xl mx-auto px-4 py-16">
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold text-[#1B3A6B]">Choose Your Plan</h1>
        <p className="text-[#4A4640] mt-3 text-lg">
          Your whole family is included. Family members of a paying member join free.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
        {PLANS.map(plan => (
          <div
            key={plan.tier}
            className={`rounded-2xl border-2 p-6 ${
              plan.highlight ? 'border-[#1A7A6A] bg-[#E8F5F4]' : 'border-[#E8E6DF] bg-white'
            }`}
          >
            {plan.highlight && (
              <span className="inline-block bg-[#1A7A6A] text-white text-xs font-semibold px-3 py-1 rounded-full mb-3">
                Most Popular
              </span>
            )}
            <h2 className="text-2xl font-bold text-[#1B3A6B]">{plan.name}</h2>
            <p className="text-[#4A4640] text-sm mt-1">{plan.blurb}</p>
            <p className="text-4xl font-bold text-[#1B3A6B] mt-4">
              {plan.price}
              <span className="text-base font-normal text-[#5E5852]">/mo</span>
            </p>
            <p className="text-sm text-[#5E5852] mt-1">or {plan.annual}/yr (save 10%)</p>
            <ul className="mt-5 space-y-2 text-sm text-[#1A1814]">
              {plan.features.map(f => (
                <li key={f} className="flex gap-2">
                  <span className="text-[#1A7A6A] font-bold">✓</span>
                  <span>{f}</span>
                </li>
              ))}
            </ul>
            <Link
              href="/signup"
              className={`mt-6 block w-full py-3 rounded-lg font-medium text-center transition ${
                plan.highlight
                  ? 'bg-[#1A7A6A] text-white hover:bg-[#1B3A6B]'
                  : 'bg-[#1B3A6B] text-white hover:bg-[#122848]'
              }`}
            >
              Get Started with {plan.name}
            </Link>
          </div>
        ))}
      </div>

      <p className="text-center text-sm text-[#5E5852]">
        Questions? Call (650) 760-9680 or email{' '}
        <a href="mailto:welcome@thriveathome.app" className="underline text-[#1B3A6B]">
          welcome@thriveathome.app
        </a>
        .
      </p>
    </main>
  )
}
