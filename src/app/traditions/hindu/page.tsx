import Link from 'next/link'
import PublicPage from '@/components/layout/PublicPage'
import Card from '@/components/ui/Card'
import { directoryHref } from '@/lib/vendors/traditions'

export const metadata = {
  title: 'Tamil Hindu Weddings',
  alternates: { canonical: '/traditions/hindu' },
}

export default function TamilHinduPage() {
  return (
    <PublicPage title="Tamil Hindu weddings" intro="An introduction to ceremony traditions and planning conversations for Tamil Hindu weddings.">
      <Link href="/traditions" className="text-sm font-medium text-primary hover:underline">All wedding traditions</Link>
      <Card className="space-y-3 p-6 text-ink sm:p-8">
        <h2 className="font-[family-name:var(--font-heading)] text-xl text-plum">Ceremony customs</h2>
        <p>Many ceremonies include blessings, an exchange of garlands and the tying of the thaali, a wedding pendant. Depending on the tradition, the couple may also take part in rites around a sacred fire. The sequence and who takes part can vary by family, region and temple.</p>
        <p>Ask your priest and families to walk through the ceremony together. Confirm the timing, the items each family will bring and the roles relatives will have.</p>
        <p className="text-sm">
          <a className="text-primary underline" href="https://sarana.lk/blog/tamil-hindu-wedding-traditions">Further reading on Sri Lankan Tamil Hindu wedding customs</a>
        </p>
      </Card>
      <Card className="space-y-3 p-6 text-ink sm:p-8">
        <h2 className="font-[family-name:var(--font-heading)] text-xl text-plum">Planning with your venue and vendors</h2>
        <p>Ask the temple or venue about setup, photography and, if your ceremony includes a sacred fire, where it can be used. Share the ceremony order with your vendors so they know when to be ready and where they can work.</p>
      </Card>
      <Link className="inline-flex rounded-full bg-plum px-5 py-3 text-sm font-medium text-white hover:bg-primary" href={directoryHref('/vendors', { tradition: 'tamil-hindu' })}>Browse Tamil Hindu wedding vendors</Link>
    </PublicPage>
  )
}
