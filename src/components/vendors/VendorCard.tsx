import Link from 'next/link'
import { MapPin, ExternalLink } from 'lucide-react'
import Card from '@/components/ui/Card'
import ListingBadges from '@/components/vendors/ListingBadges'

interface VendorCardProps {
  imagePath?: string | null
  vendor: {
    slug: string
    name: string
    description: string | null
    city: string
    area: string | null
    pricing_range: string | null
    vendor_categories?: { name: string } | null
    is_featured: boolean
    verified?: boolean
    premium?: boolean
    premiumPreview?: boolean
  }
}

export default function VendorCard({ vendor, imagePath }: VendorCardProps) {
  const imageUrl = imagePath ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/vendor-photos/${imagePath}` : null
  const locality = [...new Set([vendor.city?.trim(), vendor.area?.trim()].filter(Boolean))].join(', ')
  return (
    <Link href={`/vendor/${vendor.slug}`}>
      <Card hover className="overflow-hidden h-full flex flex-col">
        <div className="aspect-[2/1] bg-gradient-to-br from-primary-soft to-lilac flex items-center justify-center relative">
          {imageUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={imageUrl} alt={vendor.name} loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
          ) : (
            <span className="font-[family-name:var(--font-heading)] text-5xl text-plum/30">
              {vendor.name.charAt(0)}
            </span>
          )}
          {vendor.is_featured && (
            <span className="absolute top-3 right-3 bg-primary text-white text-[10px] font-medium px-2 py-0.5 rounded-full">
              Featured
            </span>
          )}
        </div>
        <div className="p-4 flex-1 flex flex-col">
          <h3 className="font-[family-name:var(--font-heading)] text-base text-ink mb-1">
            {vendor.name}
          </h3>
          <div className="mb-2"><ListingBadges verified={vendor.verified} premium={vendor.premium} premiumPreview={vendor.premiumPreview} compact /></div>
          {vendor.vendor_categories?.name && (
            <p className="mb-1 text-xs font-medium text-plum">{vendor.vendor_categories.name}</p>
          )}
          {locality && <div className="flex items-center gap-1 text-xs text-muted mb-2">
            <MapPin className="h-3 w-3" />
            {locality}
          </div>}
          {vendor.description?.trim() && (
            <p className="text-xs text-muted line-clamp-2 flex-1">
              {vendor.description}
            </p>
          )}
          <div className="flex items-center justify-between mt-3 pt-3 border-t border-border-soft">
            {vendor.pricing_range?.trim() ? (
              <span className="text-xs text-muted">{vendor.pricing_range}</span>
            ) : (
              <span className="text-xs text-muted">Contact for pricing</span>
            )}
            <ExternalLink className="h-3.5 w-3.5 text-primary" />
          </div>
        </div>
      </Card>
    </Link>
  )
}
