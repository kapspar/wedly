import Link from 'next/link'
import PublicPage from '@/components/layout/PublicPage'
import Card from '@/components/ui/Card'

export const metadata = { title: 'About PlanWedly', alternates: { canonical: '/about' } }

export default function AboutPage() {
  return (
    <PublicPage title="About PlanWedly" intro="Wedding planning and vendor discovery for the GTA Tamil community.">
      <Card className="space-y-4 p-6 text-ink sm:p-8">
        <h2 className="font-[family-name:var(--font-heading)] text-xl text-plum">Find vendors and plan together</h2>
        <p>PlanWedly brings local vendor discovery and wedding planning into one place. Couples can browse vendors, explore Tamil wedding traditions, and use shared tools for their budget, guests and schedule.</p>
        <p>Some directory listings are unclaimed. Businesses can claim their listing to manage it and tell couples about their services and experience.</p>
        <div className="flex flex-wrap gap-x-5 gap-y-3 text-sm font-medium text-primary">
          <Link className="hover:underline" href="/vendors">Browse vendors</Link>
          <Link className="hover:underline" href="/traditions">Explore traditions</Link>
          <Link className="hover:underline" href="/contact">Contact PlanWedly</Link>
        </div>
      </Card>
    </PublicPage>
  )
}
