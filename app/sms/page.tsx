import Link from 'next/link'

export const metadata = {
  title: 'Text message program — ThriveAtHome',
  description: 'How ThriveAtHome text messages work: what we send, how to opt in, and how to opt out.',
}

const h2 = { fontFamily: 'var(--font-display)', fontSize: 22, color: 'var(--color-navy)', margin: '32px 0 8px' } as const
const p = { fontSize: 16, lineHeight: 1.65, color: '#374151', margin: '0 0 12px' } as const

export default function SmsProgramPage() {
  return (
    <main style={{ maxWidth: 720, margin: '0 auto', padding: '40px 20px 80px', fontFamily: 'var(--font-body)' }}>
      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 34, color: 'var(--color-navy)', margin: '0 0 12px' }}>ThriveAtHome text message program</h1>
      <p style={p}>ThriveAtHome helps older adults live independently at home. With your permission, we send text messages to members, and to family members they have authorized.</p>

      <h2 style={h2}>What we send</h2>
      <ul style={{ ...p, paddingLeft: 22 }}>
        <li>Reminders for appointments, prescription refills and renewals</li>
        <li>Safety alerts, such as a possible scam call or a missed check-in</li>
        <li>Weekly family updates</li>
      </ul>
      <p style={p}>We do not send marketing or promotional texts. Message frequency varies. Message and data rates may apply.</p>

      <h2 style={h2}>How to opt in</h2>
      <p style={p}>Texts are optional. Sign in, go to Text messages in your account, enter your mobile number, and check the box that says you agree to receive texts from ThriveAtHome. The box is never checked for you. Agreeing is not a condition of buying or using any ThriveAtHome service.</p>

      <h2 style={h2}>How to opt out or get help</h2>
      <p style={p}>Reply <strong>STOP</strong> to any message to stop all texts. Reply <strong>START</strong> to turn them back on. Reply <strong>HELP</strong> for help, or call us at (650) 760-9680, or email care@thriveathome.app.</p>

      <h2 style={h2}>Example messages</h2>
      <ul style={{ ...p, paddingLeft: 22 }}>
        <li>ThriveAtHome: Reminder - your appointment with Dr. Lee is tomorrow at 10:00 AM. Reply STOP to opt out, HELP for help.</li>
        <li>ThriveAtHome: Possible scam call flagged for Margaret. Call us at (650) 760-9680 if you need help. Reply STOP to opt out.</li>
        <li>ThriveAtHome: Your weekly family update is ready: https://www.thriveathome.app/family. Msg and data rates may apply. Reply STOP to opt out.</li>
      </ul>

      <h2 style={h2}>Your information</h2>
      <p style={p}>We do not sell or share mobile phone numbers or text message opt-in information with third parties or affiliates for marketing or promotional purposes. Read our <Link href="/privacy" style={{ color: 'var(--color-teal)' }}>Privacy Policy</Link> and <Link href="/terms" style={{ color: 'var(--color-teal)' }}>Terms of Service</Link>.</p>
    </main>
  )
}
