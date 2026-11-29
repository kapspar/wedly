import Link from 'next/link'
import PublicPage from '@/components/layout/PublicPage'
import Card from '@/components/ui/Card'
import { directoryHref } from '@/lib/vendors/traditions'

export const metadata = {
  title: 'Tamil Christian and Catholic Weddings',
  alternates: { canonical: '/traditions/christian' },
}

export default function TamilChristianPage() {
  return (
    <PublicPage title="Tamil Christian and Catholic weddings" intro="Plan a wedding that reflects your church community, family traditions and the languages your guests share.">
      <Link href="/traditions" className="text-sm font-medium text-primary hover:underline">All wedding traditions</Link>
      <Card className="space-y-3 p-6 text-ink sm:p-8">
        <h2 className="font-[family-name:var(--font-heading)] text-xl text-plum">Planning the church ceremony</h2>
        <p>Christian wedding services vary by denomination and congregation. Depending on the service, the ceremony may include Scripture readings, prayers, the couple’s consent and vows, and a blessing. Ask your minister or officiant which elements you can choose and whether readings or hymns can be in Tamil, English or both.</p>
        <p className="text-sm"><a className="text-primary underline" href="https://www.anglican.ca/resources/bas/">Anglican Church of Canada service guide</a></p>
      </Card>
      <Card className="space-y-3 p-6 text-ink sm:p-8">
        <h2 className="font-[family-name:var(--font-heading)] text-xl text-plum">Catholic parish preparation</h2>
        <p>If you’re planning to marry in a Catholic parish, speak with the priest early about marriage preparation and the form of the ceremony. Ask whether it will be celebrated within Mass and what to discuss if you and your partner have different faith backgrounds.</p>
        <p>Share any Tamil family customs you hope to include. Your officiant can advise which fit the service, and your families can help decide what to include at the reception.</p>
        <p className="text-sm"><a className="text-primary underline" href="https://www.archtoronto.org/en/offices-and-ministries/sub-sites/marriage/marriage/for-couples/sacrament-of-matrimony/">Archdiocese of Toronto marriage guidance</a></p>
      </Card>
      <div className="flex flex-wrap gap-3">
        <Link className="rounded-full bg-plum px-5 py-3 text-sm font-medium text-white hover:bg-primary" href={directoryHref('/vendors', { tradition: 'tamil-christian' })}>Browse Tamil Christian wedding vendors</Link>
        <Link className="rounded-full border border-border-soft px-5 py-3 text-sm font-medium text-plum hover:border-primary" href={directoryHref('/vendors', { tradition: 'tamil-catholic' })}>Browse Tamil Catholic wedding vendors</Link>
      </div>
    </PublicPage>
  )
}
