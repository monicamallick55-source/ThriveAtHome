import { requireAuth } from '@/lib/auth'
import SmsConsent from '@/components/shared/SmsConsent'

export const metadata = { title: 'Text messages — ThriveAtHome' }

export default async function TextMessagesPage() {
  await requireAuth()
  return (
    <main style={{ maxWidth: 640, margin: '0 auto', padding: '24px 16px 120px', fontFamily: 'var(--font-body)' }}>
      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 30, color: 'var(--color-navy)', margin: '0 0 8px' }}>Text messages</h1>
      <p style={{ color: '#4b5563', fontSize: 16, lineHeight: 1.5, margin: '0 0 20px' }}>
        Choose whether ThriveAtHome sends you texts. They are optional, and you can turn them off at any time here or by replying STOP to any message.
      </p>
      <SmsConsent />
    </main>
  )
}
