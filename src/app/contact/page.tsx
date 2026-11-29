import Link from 'next/link'
import PublicPage from '@/components/layout/PublicPage'
import Card from '@/components/ui/Card'
import { SITE_CONTACT_EMAIL } from '@/lib/constants'

export const metadata = { title: 'Contact PlanWedly', alternates: { canonical: '/contact' } }

export default function ContactPage() {
  return (
    <PublicPage title="Contact PlanWedly" intro="Get help with your account, share feedback or flag a correction to a directory listing.">
      <Card className="space-y-4 p-6 text-ink sm:p-8">
        <h2 className="font-[family-name:var(--font-heading)] text-xl text-plum">Email PlanWedly</h2>
        <p>For listing corrections, include the listing URL and a short description of what needs updating.</p>
        <a className="font-medium text-primary underline" href={`mailto:${SITE_CONTACT_EMAIL}`}>{SITE_CONTACT_EMAIL}</a>
      </Card>
      <Card className="space-y-3 p-6 text-ink sm:p-8">
        <h2 className="font-[family-name:var(--font-heading)] text-xl text-plum">Vendor and privacy requests</h2>
        <p>Use the <Link className="text-primary underline" href="/auth/signup/vendor">business portal</Link> to get started with a listing. For a quote or availability, use the inquiry form on the <Link className="text-primary underline" href="/vendors">vendor’s profile</Link>.</p>
        <p>See the <Link className="text-primary underline" href="/privacy">privacy policy</Link> for help with personal information requests.</p>
      </Card>
    </PublicPage>
  )
}
