import Link from 'next/link'
import PublicPage from '@/components/layout/PublicPage'

export default function NotFound() {
  return (
    <PublicPage title="Page not found" intro="This page may have moved or the link may be out of date.">
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/" className="rounded-full bg-plum px-5 py-3 text-sm font-medium text-white hover:bg-primary">Back to PlanWedly home</Link>
        <Link href="/vendors" className="rounded-full border border-border-soft px-5 py-3 text-sm font-medium text-plum hover:border-primary">Browse vendors</Link>
      </div>
    </PublicPage>
  )
}
