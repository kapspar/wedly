import { directoryHref, selectedTraditions } from '@/lib/vendors/traditions'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ChevronLeft, MapPin, Globe, Phone, Mail, ExternalLink, AtSign } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import Card from '@/components/ui/Card'
import VendorCategoryIcon from '@/components/vendors/VendorCategoryIcon'
import InquiryForm from '@/components/vendors/InquiryForm'
import SaveVendorButton from '@/components/vendors/SaveVendorButton'
import VendorAnalytics from '@/components/analytics/VendorAnalytics'
import PublicReviews, { type PublicReview } from '@/components/vendors/PublicReviews'
import { billingAdmin } from '@/lib/billing/stripe'
import { galleryStart, httpsLink, photoSrc } from '@/lib/vendors/portfolio'
import { vendorEntitlements } from '@/lib/vendors/entitlements'
import ListingBadges from '@/components/vendors/ListingBadges'
import VendorAvailabilityCalendar from '@/components/vendors/VendorAvailabilityCalendar'
import PublicVendorExperience from '@/components/vendors/PublicVendorExperience'
import PremiumVendorDetails, { type PremiumData } from '@/components/vendors/PremiumVendorDetails'
import type { Metadata } from 'next'

interface Props {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ preview?: string }>
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  if ((await searchParams).preview === '1') return { title: 'Listing preview — PlanWedly', robots: { index: false, follow: false } }
  const { slug } = await params
  const supabase = await createClient()
  const { data: vendor } = await supabase
    .from('vendors')
    .select('name, description, city')
    .eq('slug', slug)
    .eq('is_published', true)
    .single()
  if (!vendor) return { title: 'Vendor Not Found' }
  return {
    title: `${vendor.name} — ${vendor.city}`,
    description: vendor.description ?? `${vendor.name} — Wedding vendor in ${vendor.city}`,
  }
}

export default async function VendorPage({ params, searchParams }: Props) {
  const { slug } = await params
  const preview = (await searchParams).preview === '1'
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (preview && !user) notFound()

  // Keep the vendor lookup independent of optional relationships.
  const query = supabase.from('vendors').select('*').eq('slug', slug)
  const { data: vendor, error: vendorError } = await (preview
    ? query.eq('claimed_by', user!.id).eq('is_claimed', true)
    : query.eq('is_published', true)).maybeSingle()

  if (vendorError) console.error('Vendor detail lookup failed:', vendorError.code, vendorError.message)
  if (!vendor) notFound()

  const { data: categoryRow, error: categoryError } = await supabase
    .from('vendor_categories')
    .select('id,name,slug,icon')
    .eq('id', vendor.category_id)
    .maybeSingle()
  if (categoryError) console.error('Vendor category lookup failed:', categoryError.code, categoryError.message)

  const { data: experience } = vendor.is_claimed
    ? await supabase.from('vendor_wedding_experience').select('traditions,cultures,ceremonies,notes,category_details').eq('vendor_id', vendor.id).maybeSingle()
    : { data: null }
  const { data: researchedTraditions, error: researchError } = vendor.is_published
    ? await supabase.from('vendor_tradition_research')
      .select('tradition,evidence_url,evidence_note').eq('vendor_id', vendor.id).order('tradition')
    : { data: null, error: null }
  if (researchError) console.error('Vendor tradition research lookup failed:', researchError.code, researchError.message)
  const experienceCategories = categoryRow ? [categoryRow] : []
  if (experience && Object.keys(experience.category_details).length) {
    const { data: memberships } = await supabase.from('vendor_category_memberships').select('category_id').eq('vendor_id', vendor.id)
    const additionalIds = (memberships ?? []).map(row => row.category_id).filter(id => id !== vendor.category_id)
    if (additionalIds.length) {
      const { data: additional } = await supabase.from('vendor_categories').select('id,name,slug,icon').in('id', additionalIds).order('display_order')
      experienceCategories.push(...(additional ?? []))
    }
  }

  const listingBadges = (await vendorEntitlements([vendor])).get(vendor.id)
  const { data: photos } = await supabase.from('vendor_photos')
    .select('id,storage_path,storage_bucket,alt_text,sort_order').eq('vendor_id', vendor.id).lt('sort_order', galleryStart)
  const { data: galleryPhotos } = listingBadges?.premiumAccess
    ? await billingAdmin().from('vendor_photos').select('id,storage_path,storage_bucket,alt_text,sort_order')
      .eq('vendor_id', vendor.id).gte('sort_order', galleryStart).order('sort_order')
    : { data: null }

  let isSaved = false
  let shortlistWeddingId: string | null = null
  if (user && !preview) {
    const {data:wedding}=await supabase.from('weddings').select('id').limit(1).maybeSingle()
    if(wedding){
      shortlistWeddingId = wedding.id
      const {data:saved}=await supabase.from('wedding_vendor_shortlist')
        .select('vendor_id').eq('wedding_id',wedding.id).eq('vendor_id',vendor.id).maybeSingle()
      isSaved=!!saved
    } else {
      const {data:saved}=await supabase.from('saved_vendors').select('vendor_id').eq('couple_id',user.id).eq('vendor_id',vendor.id).maybeSingle()
      isSaved=!!saved
    }
  }

  const category = categoryRow ?? { id: vendor.category_id, name: 'Vendors', slug: '', icon: null }

  const websiteValue = vendor.website_url?.trim()
  const website = httpsLink(websiteValue)
    ?? (/^http:\/\//i.test(websiteValue ?? '') && httpsLink(websiteValue?.replace(/^http:/i, 'https:'))
      ? websiteValue : null)
  const phone = vendor.phone?.trim()
  const email = vendor.email?.trim()
  const streetAddress = category.slug === 'venues' ? vendor.street_address?.trim() : undefined
  const locality = [...new Set([vendor.city?.trim(), vendor.area?.trim()].filter(Boolean))].join(', ')
  const socialLinks = [
    { key: 'instagram', label: 'Instagram', url: vendor.instagram_url },
    { key: 'tiktok', label: 'TikTok', url: vendor.tiktok_url },
    { key: 'facebook', label: 'Facebook', url: vendor.facebook_url },
    { key: 'youtube', label: 'YouTube', url: vendor.youtube_url },
    { key: 'pinterest', label: 'Pinterest', url: vendor.pinterest_url },
    { key: 'snapchat', label: 'Snapchat', url: vendor.snapchat_url },
    { key: 'linkedin', label: 'LinkedIn', url: vendor.linkedin_url },
    { key: 'whatsapp', label: 'WhatsApp', url: vendor.whatsapp_url },
  ].flatMap(link => {
    const url = httpsLink(link.url)
    return url ? [{ ...link, url }] : []
  })

  const directoryPhoto = photos?.find(photo => photo.sort_order === 0)
  const logoPhoto = photos?.find(photo => photo.sort_order === 1)
  const bannerPhoto = photos?.find(photo => photo.sort_order === 2) ?? directoryPhoto
  const hasPhotos = !!bannerPhoto

  const today=new Date().toISOString().slice(0,10)
  const {data:calendarEntries}=listingBadges?.premiumAccess?await billingAdmin().from('vendor_availability')
    .select('available_date,status').eq('vendor_id',vendor.id)
    .gte('available_date',today).order('available_date').limit(366):{data:[] as {available_date:string;status:string}[]}

  const {data:premiumContent}=listingBadges?.premiumAccess?await billingAdmin().from('vendor_premium_profiles')
    .select('packages,faqs,highlights,video_urls').eq('vendor_id',vendor.id).maybeSingle():
    {data:null}

  // Public pages use server-only access: the reviews table (including proof
  // of service, reviewer identity and moderation notes) has no browser grants.
  // Select only explicitly approved display fields; never leak evidence.
  let publicReviews: PublicReview[] = []
  let approvedReviewCount = 0
  let publicRatingAverage: number | null = null
  const { data: approved, count, error: reviewError } = await billingAdmin().from('reviews')
    .select('id,rating,body,service_date,created_at,customer_verified,communication_rating,quality_rating,value_rating,reliability_rating,vendor_response,response_status', { count: 'exact' })
    .eq('vendor_id', vendor.id).eq('moderation_status', 'approved').eq('is_approved', true)
    .order('created_at', { ascending: false }).limit(1000)
  if (reviewError) {
    console.error('Could not load public reviews:', reviewError.message)
  } else {
    approvedReviewCount = count ?? 0
    publicReviews = (approved ?? []).slice(0,20) as PublicReview[]
    // Never publish an aggregate star score from only 1–2 reviews.
    // If more than 1000 exist, fail closed rather than computing a partial mean.
    if (approvedReviewCount >= 3 && approvedReviewCount <= 1000 && approved?.length === approvedReviewCount) {
      publicRatingAverage = approved.reduce((sum, review) => sum + review.rating, 0) / approvedReviewCount
    }
  }

  return (
    <>
      <Navbar />
      {!preview && <VendorAnalytics vendorId={vendor.id} />}
      {preview && <aside className="flex flex-wrap items-center justify-center gap-x-4 bg-plum px-4 py-3 text-sm text-white">
        <span>{vendor.is_published ? 'Public listing preview' : 'Unpublished listing preview'}</span>
        <Link className="inline-flex min-h-11 items-center font-semibold underline" href={`/vendor/dashboard/${vendor.id}`}>Back to editor</Link>
        {vendor.is_published && <Link className="inline-flex min-h-11 items-center font-semibold underline" href={`/vendor/${vendor.slug}`}>Open live listing</Link>}
      </aside>}
      <main className="flex-1 [overflow-wrap:anywhere]">
        {/* Hero banner */}
        <div className="relative">
          <div
            className={`h-64 sm:h-80 ${
              hasPhotos
                ? 'bg-plum/10'
                : 'bg-gradient-to-br from-primary-soft via-lilac/70 to-ivory'
            } overflow-hidden`}
          >
            {bannerPhoto ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={photoSrc(bannerPhoto)}
                alt={bannerPhoto.alt_text ?? vendor.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <span className="font-[family-name:var(--font-logo)] text-8xl sm:text-9xl italic font-light text-primary/15">
                  {vendor.name.charAt(0)}
                </span>
              </div>
            )}
            {hasPhotos && <div className="absolute inset-0 bg-plum/30" />}
          </div>

          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 -mt-16 relative z-10">
            <Card className="p-6 sm:p-8 shadow-md">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div>
                  {logoPhoto && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={photoSrc(logoPhoto)} alt={`${vendor.name} logo`}
                      className="mb-4 h-20 w-20 rounded-2xl border border-border-soft bg-white object-contain p-1" />
                  )}
                  <Link
                    href={category.slug ? `/vendors/${category.slug}` : '/vendors'}
                    className="inline-flex items-center gap-1 text-xs text-muted hover:text-plum transition-colors mb-3"
                  >
                    <ChevronLeft className="h-3 w-3" />
                    <VendorCategoryIcon icon={category.icon} className="h-3 w-3" />
                    {category.name}
                  </Link>
                  <h1 className="font-[family-name:var(--font-heading)] text-2xl sm:text-3xl text-ink mb-2">
                    {vendor.name}
                  </h1>
                  <div className="mb-3"><ListingBadges verified={listingBadges?.verified} premium={listingBadges?.premium} premiumPreview={listingBadges?.premiumPreview} /></div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="flex items-center gap-1 text-sm text-muted">
                      <MapPin className="h-4 w-4 text-primary" />
                      {locality}
                    </span>
                    {vendor.service_areas?.length > 0 && <span className="text-sm text-muted">Serves: {vendor.service_areas.join(', ')}</span>}
                    {vendor.pricing_range && (
                      <span className="text-sm text-muted bg-primary-soft px-3 py-0.5 rounded-full font-medium">
                        {vendor.pricing_range}
                      </span>
                    )}
                    {vendor.is_featured && (
                      <span className="text-xs text-white bg-primary px-2.5 py-0.5 rounded-full font-medium">
                        Featured
                      </span>
                    )}
                  </div>
                </div>
                {!preview && <div className="flex flex-col items-start sm:items-end gap-3">
                  <SaveVendorButton vendorId={vendor.id} vendorSlug={vendor.slug} initialSaved={isSaved} userId={user?.id} weddingId={shortlistWeddingId} />
                  {user && vendor.claimed_by !== user.id && (
                    <Link href={`/vendor/${vendor.slug}/review`}
                      className="inline-flex items-center justify-center rounded-xl border border-primary px-4 py-2 text-sm font-medium text-primary hover:bg-primary-soft/30 transition-colors">
                      Leave a Review
                    </Link>
                  )}
                  {!vendor.is_claimed && !vendor.claimed_by && (
                    <Link
                      href={`/vendor/claim/${vendor.slug}`}
                      className="inline-flex items-center justify-center rounded-xl border border-primary px-4 py-2 text-sm font-medium text-primary hover:bg-primary-soft/30 transition-colors"
                    >
                      Claim This Business
                    </Link>
                  )}
                </div>}
              </div>
            </Card>
          </div>
        </div>

        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

            {/* Main Content */}
            <div className="lg:col-span-2 space-y-8">
              {/* About */}
              {vendor.description && (
                <Card className="p-6 sm:p-8">
                  <h2 className="font-[family-name:var(--font-heading)] text-xl text-ink mb-4">
                    About
                  </h2>
                  <p className="text-muted leading-relaxed whitespace-pre-line">
                    {vendor.description}
                  </p>
                </Card>
              )}

              {/* Gallery */}
              {listingBadges?.premiumAccess && galleryPhotos && galleryPhotos.length > 0 && (
                <Card className="p-6 sm:p-8">
                  <h2 className="font-[family-name:var(--font-heading)] text-xl text-ink mb-5">
                    Gallery
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {galleryPhotos.map((photo, idx) => (
                      <div
                        key={photo.id}
                        className={`bg-primary-soft/40 rounded-xl overflow-hidden ${
                          idx === 0 ? 'col-span-2 sm:col-span-2 aspect-video' : 'aspect-square'
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={photoSrc(photo)}
                          alt={photo.alt_text ?? `${vendor.name} photo ${idx + 1}`}
                          className="w-full h-full object-cover"
                          loading={idx === 0 ? 'eager' : 'lazy'}
                        />
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {experience && <PublicVendorExperience experience={experience} categories={experienceCategories} />}
              {!!researchedTraditions?.length && (
                <Card className="space-y-4 p-6 sm:p-8">
                  <h2 className="font-[family-name:var(--font-heading)] text-xl text-ink">Wedding tradition research</h2>
                  <p className="text-sm text-muted">Based on public sources reviewed by PlanWedly.</p>
                  <ul className="space-y-3">
                    {researchedTraditions.map(({ tradition, evidence_url, evidence_note }) => {
                      const label = selectedTraditions([tradition])[0]?.[1] ?? tradition
                      return (
                        <li key={tradition} className="space-y-1 text-sm">
                          <Link className="font-medium text-plum hover:underline" href={directoryHref('/vendors', { tradition })}>{label}</Link>
                          <p className="text-ink">{evidence_note}</p>
                          <a className="text-primary underline" href={evidence_url}>View source</a>
                        </li>
                      )
                    })}
                  </ul>
                </Card>
              )}
              {listingBadges?.premiumAccess && premiumContent && <PremiumVendorDetails data={premiumContent as PremiumData}/>}
              {listingBadges?.premiumAccess && !!calendarEntries?.length && <VendorAvailabilityCalendar initialEntries={calendarEntries} />}

              {/* Only PlanWedly-moderated reviews; no public ratings for fewer than three. */}
              <PublicReviews reviews={publicReviews} count={approvedReviewCount} average={publicRatingAverage} slug={vendor.slug} readOnly={preview} />

              {/* Inquiry Form */}
              {!preview && <Card className="p-6 sm:p-8">
                <h2 id="inquiry" className="scroll-mt-24 font-[family-name:var(--font-heading)] text-xl text-ink mb-2">
                  Send an Inquiry
                </h2>
                <p className="text-sm text-muted mb-5">
                  Tell {vendor.name} about your wedding and what you&apos;re looking for.
                </p>
                <InquiryForm
                  vendorId={vendor.id}
                  vendorName={vendor.name}
                  vendorSlug={vendor.slug}
                  userId={user?.id}
                />
              </Card>}
            </div>

            {/* Sidebar */}
            <div className="space-y-5">
              {/* Contact Info */}
              <Card className="p-6">
                <h3 className="font-[family-name:var(--font-heading)] text-base text-ink mb-4">
                  Contact
                </h3>
                <div className="space-y-3">
                  {website && (
                    <a
                      href={website}
                      data-analytics-outbound="website"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2.5 text-sm text-muted hover:text-plum transition-colors group"
                    >
                      <Globe className="h-4 w-4 text-primary flex-shrink-0" />
                      <span className="truncate flex-1">Website</span>
                      <ExternalLink className="h-3 w-3 opacity-40 group-hover:opacity-100 flex-shrink-0" />
                    </a>
                  )}
                  {phone && (
                    <a
                      href={`tel:${phone}`}
                      className="flex items-center gap-2.5 text-sm text-muted hover:text-plum transition-colors"
                    >
                      <Phone className="h-4 w-4 text-primary flex-shrink-0" />
                      {phone}
                    </a>
                  )}
                  {email && (
                    <a
                      href={`mailto:${email}`}
                      className="flex items-center gap-2.5 text-sm text-muted hover:text-plum transition-colors"
                    >
                      <Mail className="h-4 w-4 text-primary flex-shrink-0" />
                      <span className="truncate">{email}</span>
                    </a>
                  )}
                  {socialLinks.map(link => (
                    <a
                      key={link.key}
                      href={link.url}
                      data-analytics-outbound={link.key}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2.5 text-sm text-muted hover:text-plum transition-colors group"
                    >
                      <AtSign className="h-4 w-4 text-primary flex-shrink-0" />
                      <span className="flex-1">{link.label}</span>
                      <ExternalLink className="h-3 w-3 opacity-40 group-hover:opacity-100 flex-shrink-0" />
                    </a>
                  ))}
                  {!website && !phone && !email && socialLinks.length === 0 && (
                    <p className="text-sm text-muted">
                      Use the inquiry form below to get in touch.
                    </p>
                  )}
                </div>
              </Card>

              {/* Location */}
              {(streetAddress || locality) && <Card className="p-6">
                <h3 className="font-[family-name:var(--font-heading)] text-base text-ink mb-3">
                  Location
                </h3>
                <div className="flex items-start gap-2.5 text-sm text-muted">
                  <MapPin className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                  <address className="not-italic">
                    {streetAddress && <span className="block">{streetAddress}</span>}
                    {locality}
                  </address>
                </div>
              </Card>}

              {/* Pricing */}
              {vendor.pricing_range && (
                <Card className="p-6">
                  <h3 className="font-[family-name:var(--font-heading)] text-base text-ink mb-3">
                    Pricing
                  </h3>
                  <p className="text-sm text-muted">{vendor.pricing_range}</p>
                </Card>
              )}

              {/* Back to category */}
              <div className="pt-2">
                <Link
                  href={category.slug ? `/vendors/${category.slug}` : '/vendors'}
                  className="flex items-center gap-1.5 text-sm text-muted hover:text-plum transition-colors"
                >
                  <ChevronLeft className="h-4 w-4" />
                  All {category.name}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  )
}
