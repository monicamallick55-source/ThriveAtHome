import { redirect } from 'next/navigation'

// Add-ons are not for sale yet. The original catalog page is in git history
// (see the commit before this one) and can be restored when add-ons launch.
export default function AddOnsPage() {
  redirect('/dashboard')
}
