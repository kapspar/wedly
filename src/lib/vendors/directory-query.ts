import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/types/database'
import { directoryPageCount, directoryRange } from '@/lib/vendors/directory-pagination'
import { directoryPattern, directorySearch, traditionFilter } from '@/lib/vendors/traditions'

type DirectoryOptions = {
  page: number
  tradition: ReturnType<typeof traditionFilter>
  q?: string
  city?: string
  serves?: string
  vendorIds?: string[]
  loadCities?: boolean
}

export async function loadVendorDirectory(supabase: SupabaseClient<Database>, options: DirectoryOptions) {
  const { page, tradition, serves, vendorIds, loadCities } = options
  if (vendorIds?.length === 0) return { vendors: [], total: 0, cities: [], loadFailed: false }

  const select = <Columns extends string>(columns: Columns, count?: 'exact') => tradition
    ? supabase.rpc('vendors_with_tradition', { p_tradition: tradition }, { count }).select(columns)
    : supabase.from('vendors').select(columns, { count })
  const q = directorySearch(options.q)
  const city = directoryPattern(options.city)

  type Filterable<Query> = {
    eq(column: 'is_published', value: boolean): Query
    in(column: 'id', values: string[]): Query
    or(filters: string): Query
    ilike(column: 'city', pattern: string): Query
    contains(column: 'service_areas', values: string[]): Query
  }

  function applyFilters<Query extends Filterable<Query>>(query: Query) {
    query = query.eq('is_published', true)
    if (vendorIds) query = query.in('id', vendorIds)
    if (q) query = query.or(q)
    if (city) query = query.ilike('city', city)
    if (typeof serves === 'string' && serves) query = query.contains('service_areas', [serves])
    return query
  }

  const columns = 'id,slug,name,description,city,area,pricing_range,is_featured,is_claimed,claimed_by,priority,is_published,service_areas'
  const { start, end } = directoryRange(page)
  const cardsQuery = applyFilters(select(`${columns},vendor_categories!vendors_category_id_fkey(name),vendor_photos(storage_path,sort_order)`, 'exact'))
  // PostgREST applies embedded predicates differently on set-returning RPCs.
  const vendorsQuery = (tradition ? cardsQuery : cardsQuery.eq('vendor_photos.sort_order', 0))
    .order('is_featured', { ascending: false }).order('priority').order('name').order('id')
    .range(start, end)

  const cityQuery = tradition
    ? select('city,id,name,description,is_published,service_areas')
    : select('city')
  const [primary, facet] = await Promise.all([
    vendorsQuery,
    loadCities ? applyFilters(cityQuery) : null,
  ])
  if (facet?.error) console.error('Vendor directory city filters failed:', facet.error.message)
  const cities = [...new Set(facet?.data?.map(v => v.city) ?? [])].sort()

  if (primary.error?.code === 'PGRST103' && page > 1) {
    const count = await applyFilters(tradition ? select(columns, 'exact') : select('id', 'exact')).range(0, 0)
    if (!count.error && count.count !== null && page > directoryPageCount(count.count)) {
      return { vendors: [], total: count.count, cities, loadFailed: false }
    }
  }
  if (!primary.error) {
    return { vendors: primary.data, total: primary.count ?? 0, cities, loadFailed: false }
  }

  // A missing optional relation should not hide listings.
  console.error('Vendor directory query failed:', primary.error.code, primary.error.message)
  const fallback = await applyFilters(select(columns, 'exact'))
    .order('is_featured', { ascending: false }).order('priority').order('name').order('id')
    .range(start, end)
  if (fallback.error) console.error('Vendor directory fallback failed:', fallback.error.code, fallback.error.message)
  return {
    vendors: (fallback.data ?? []).map(vendor => ({ ...vendor, vendor_categories: null, vendor_photos: [] })),
    total: fallback.count ?? 0,
    cities,
    loadFailed: !!fallback.error,
  }
}
