import Link from 'next/link'
import PublicPage from '@/components/layout/PublicPage'
import Card from '@/components/ui/Card'

export const metadata = {
  title: 'Tamil Wedding Traditions',
  description: 'Explore Tamil Hindu and Tamil Christian wedding traditions and find vendors in the Greater Toronto Area.',
  alternates: { canonical: '/traditions' },
}

const guides = [
  { href: '/traditions/hindu', title: 'Tamil Hindu weddings', description: 'Learn about ceremony customs and what to discuss with your priest, families and venue.' },
  { href: '/traditions/christian', title: 'Tamil Christian weddings', description: 'Explore church ceremonies, Catholic parish preparation and ways to include family traditions.' },
]

export default function TraditionsPage() {
  return (
    <PublicPage title="Tamil wedding traditions" intro="Explore ceremony customs and planning considerations for Tamil weddings in the Greater Toronto Area.">
      <div className="grid gap-4 sm:grid-cols-2">
        {guides.map(({ href, title, description }) => (
          <Card key={href} className="space-y-3 p-6">
            <h2 className="font-[family-name:var(--font-heading)] text-xl text-plum">
              <Link className="underline-offset-4 hover:underline" href={href}>{title}</Link>
            </h2>
            <p className="text-sm leading-relaxed text-muted">{description}</p>
          </Card>
        ))}
      </div>
      <p className="text-sm text-muted">Customs vary by family and faith community. Use these guides to start a conversation with your families and officiant.</p>
    </PublicPage>
  )
}
