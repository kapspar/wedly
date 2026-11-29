import VendorPagination from '@/components/vendors/VendorPagination'
import { directoryPageCount, requestedDirectoryPage } from '@/lib/vendors/directory-pagination'
import { loadVendorDirectory } from '@/lib/vendors/directory-query'
import VendorTraditionFilter from '@/components/vendors/VendorTraditionFilter'
import { canonicalTraditionHref, directoryHref, traditionFilter } from '@/lib/vendors/traditions'
import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import VendorCard from '@/components/vendors/VendorCard'
import VendorSearch from '@/components/vendors/VendorSearch'
import VendorCategoryIcon from '@/components/vendors/VendorCategoryIcon'
import { cn } from '@/lib/utils'
import { vendorEntitlements } from '@/lib/vendors/entitlements'
import type { Metadata } from 'next'

interface Props {
  params: Promise<{ category: string }>
  searchParams: Promise<{ q?: string; city?: string; service?: string; tradition?: string; page?: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params
  const supabase = await createClient()
  const { data: cat } = await supabase
    .from('vendor_categories')
    .select('name')
    .eq('slug', category)
    .single()
  return { title: cat ? `${cat.name} — Wedding Vendors` : 'Vendors' }
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { category } = await params
  const sp = await searchParams
  const canonicalHref = canonicalTraditionHref(`/vendors/${category}`, sp)
  if (canonicalHref) redirect(canonicalHref)
  const supabase = await createClient()

  const { data: cat } = await supabase
    .from('vendor_categories')
    .select('*')
    .eq('slug', category)
    .single()

  if (!cat) notFound()

  const [{ data: memberships, error: membershipError }, { data: services, error: serviceError }] = await Promise.all([
    supabase.from('vendor_category_memberships').select('vendor_id').eq('category_id', cat.id),
    supabase.from('vendor_services').select('id,name,slug').eq('category_id', cat.id).order('display_order'),
  ])
  let matchingIds = (memberships ?? []).map(membership => membership.vendor_id)
  let serviceMembershipFailed = false
  if (sp.service) {
    const selectedService = services?.find(service => service.slug === sp.service)
    if (selectedService) {
      const { data: matches, error } = await supabase.from('vendor_service_memberships')
        .select('vendor_id').eq('service_id', selectedService.id)
      serviceMembershipFailed = !!error
      const serviceIds = new Set((matches ?? []).map(match => match.vendor_id))
      matchingIds = matchingIds.filter(id => serviceIds.has(id))
    } else {
      matchingIds = []
    }
  }
  const tradition = traditionFilter(sp.tradition)
  const page = requestedDirectoryPage(sp.page)
  const path = `/vendors/${category}`
  const filters = { q: sp.q, city: sp.city, service: sp.service, tradition }
  const directory = await loadVendorDirectory(supabase, { ...filters, page, vendorIds: matchingIds, loadCities: true })
  const { vendors, total, cities } = directory
  const loadFailed = directory.loadFailed || !!membershipError || !!serviceError || serviceMembershipFailed

  if (!loadFailed && page > directoryPageCount(total)) {
    const last = directoryPageCount(total)
    redirect(directoryHref(path, { ...filters, page: last === 1 ? undefined : String(last) }))
  }

  const badgeMap = await vendorEntitlements((vendors ?? []).map(vendor => ({ id: vendor.id, claimed_by: vendor.claimed_by, is_claimed: vendor.is_claimed })))

  return (
    <>
      <Navbar />
      <main className="flex-1">
        <div className="bg-gradient-to-b from-primary-soft/60 to-ivory py-10 sm:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <Link
              href={directoryHref('/vendors', { q: sp.q, city: sp.city, tradition })}
              className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink mb-4"
            >
              <ChevronLeft className="h-4 w-4" />
              All Vendors
            </Link>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-14 h-14 rounded-full bg-white shadow-sm flex items-center justify-center">
                <VendorCategoryIcon icon={cat.icon} className="h-12 w-12 text-primary" />
              </div>
              <h1 className="font-[family-name:var(--font-heading)] text-3xl sm:text-4xl text-ink">
                {cat.name}
              </h1>
            </div>
            {cat.description && (
              <p className="text-muted mb-6 max-w-lg">{cat.description}</p>
            )}
            <div className="max-w-xl">
              <VendorSearch basePath={`/vendors/${category}`} initialQuery={typeof sp.q === 'string' ? sp.q : ''} filters={{ city: sp.city, service: sp.service, tradition }} />
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {(services??[]).length>0&&<div className="mb-6 flex flex-wrap gap-2">
            <Link href={directoryHref(`/vendors/${category}`, { q: sp.q, city: sp.city, tradition })} className={`rounded-full px-3 py-2 text-sm ${!sp.service?'bg-primary text-white':'bg-white text-muted'}`}>All services</Link>
            {services?.map(service=><Link key={service.id} href={directoryHref(`/vendors/${category}`, { q: sp.q, city: sp.city, tradition, service: service.slug })} className={`rounded-full px-3 py-2 text-sm ${sp.service===service.slug?'bg-primary text-white':'bg-white text-muted'}`}>{service.name}</Link>)}
          </div>}
          <VendorTraditionFilter key={tradition ?? 'all'} path={`/vendors/${category}`} tradition={tradition} filters={{ q: sp.q, city: sp.city, service: sp.service }} />

          {/* City filter */}
          {cities.length > 1 && (
            <div className="flex flex-wrap gap-2 mb-6">
              <Link
                href={directoryHref(`/vendors/${category}`, { q: sp.q, service: sp.service, tradition })}
                className={cn(
                  'px-3 py-1 rounded-full text-xs transition-colors',
                  !sp.city
                    ? 'bg-primary text-white'
                    : 'bg-primary-soft/60 text-muted hover:bg-primary-soft'
                )}
              >
                All Cities
              </Link>
              {cities.map((city) => (
                <Link
                  key={city}
                  href={directoryHref(`/vendors/${category}`, { q: sp.q, city, service: sp.service, tradition })}
                  className={cn(
                    'px-3 py-1 rounded-full text-xs transition-colors',
                    sp.city === city
                      ? 'bg-primary text-white'
                      : 'bg-primary-soft/60 text-muted hover:bg-primary-soft'
                  )}
                >
                  {city}
                </Link>
              ))}
            </div>
          )}

          {tradition && !loadFailed && !!vendors?.length && (
            <p className="mb-2 text-sm text-muted">Matches can include vendor-reported experience or researched evidence. See each vendor profile for the source.</p>
          )}

          {loadFailed ? <p role="alert" className="mb-6 text-sm text-red-700">The vendor directory is unavailable. Please try again.</p> : <p className="text-sm text-muted mb-6">
            {total} vendor{total !== 1 ? 's' : ''} found
          </p>}

          {loadFailed ? null : vendors && vendors.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {vendors.map((vendor) => (
                <VendorCard key={vendor.id} vendor={{ ...vendor, ...badgeMap.get(vendor.id) }} imagePath={vendor.vendor_photos?.find(photo => photo.sort_order === 0)?.storage_path} />
              ))}
            </div>
          ) : (
            <div className="text-center py-16">
              <p className="text-muted">
                {sp.q || sp.city || sp.service || tradition
                  ? 'No vendors match your search. Try adjusting your filters.'
                  : 'No vendors found in this category.'}
              </p>
              {(sp.q || sp.city || sp.service || tradition) && (
                <Link
                  href={`/vendors/${category}`}
                  className="mt-4 inline-block text-sm text-primary hover:underline"
                >
                  Clear filters
                </Link>
              )}
            </div>
          )}
          {!loadFailed && <VendorPagination path={path} filters={filters} page={page} total={total} />}
        </div>
      </main>
      <Footer />
    </>
  )
}
