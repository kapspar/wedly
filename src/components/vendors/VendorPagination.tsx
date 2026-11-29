import Link from 'next/link'
import { directoryHref } from '@/lib/vendors/traditions'
import { directoryPageCount } from '@/lib/vendors/directory-pagination'

export default function VendorPagination({ path, filters, page, total }: {
  path: string
  filters: Record<string, string | undefined>
  page: number
  total: number
}) {
  const pages = directoryPageCount(total)
  if (pages < 2) return null

  const link = (target: number) => directoryHref(path, { ...filters, page: target === 1 ? undefined : String(target) })
  const button = 'inline-flex min-h-11 items-center rounded-xl border border-border-soft bg-white px-4 text-sm font-medium text-plum hover:border-primary'
  return (
    <nav aria-label="Vendor pagination" className="mt-8 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
      {page > 1 && <Link href={link(page - 1)} prefetch={false} rel="prev" className={button}>Previous</Link>}
      <span className="text-sm text-muted" aria-current="page">Page {page} of {pages}</span>
      {page < pages && <Link href={link(page + 1)} prefetch={false} rel="next" className={button}>Next</Link>}
    </nav>
  )
}
