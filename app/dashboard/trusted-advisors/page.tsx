import { redirect } from 'next/navigation'

// Duplicate of the advisors directory.
export default function TrustedAdvisorsPage() {
  redirect('/dashboard/advisors')
}
