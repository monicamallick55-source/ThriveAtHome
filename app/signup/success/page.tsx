import { redirect } from 'next/navigation'

// Old post-checkout page. Checkout now sends people to /onboarding.
export default function SignupSuccessPage() {
  redirect('/dashboard')
}
