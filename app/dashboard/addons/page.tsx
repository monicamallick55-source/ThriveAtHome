import { redirect } from 'next/navigation'

// Add-ons are not for sale yet.
export default function AddonsPage() {
  redirect('/dashboard')
}
