import HelpDock from '@/components/shared/HelpDock'

export default function MemberPortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <HelpDock />
    </>
  )
}
