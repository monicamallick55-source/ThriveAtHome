import { redirect } from 'next/navigation'

// Retired static page; the real add-ons catalog lives at /dashboard/add-ons.
export default function AddonsPage() {
  redirect('/dashboard/add-ons')
}
