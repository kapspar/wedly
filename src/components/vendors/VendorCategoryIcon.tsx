'use client'

import {
  Building2, Camera, Video, Palette, Headphones, HeartHandshake, Sparkles,
  Flower2, Gem, Plane, UtensilsCrossed, Car, Shirt, Images, ClipboardList,
  Gift, Shapes, type LucideProps,
} from 'lucide-react'

// Normalize legacy and newer taxonomy icon keys without changing vendor data.
const icons: Record<string, React.ComponentType<LucideProps>> = {
  building2: Building2, camera: Camera, video: Video, palette: Palette,
  music: Headphones, flame: HeartHandshake, sparkles: Sparkles,
  flower2: Flower2, gem: Gem, plane: Plane, utensilscrossed: UtensilsCrossed,
  car: Car, shirt: Shirt, images: Images, clipboardlist: ClipboardList,
  gift: Gift, headphones: Headphones, hearthandshake: HeartHandshake,
  calendar: ClipboardList, calendarcheck: ClipboardList, image: Images,
}

interface Props extends LucideProps {
  icon: string | null
  category?: string | null
}

export default function VendorCategoryIcon({ icon, category, className, ...props }: Props) {
  const name = category?.toLowerCase() ?? ''
  const Icon = name.includes('photography') && name.includes('media') ? Images
    : name.includes('planner') ? ClipboardList
    : name.includes('favour') || name.includes('favor') ? Gift
    : name.includes('clothing') ? Shirt
    : icons[(icon ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')] ?? Shapes
  return <Icon aria-hidden="true" strokeWidth={1.8} {...props} className={`shrink-0 text-primary ${className ?? ''}`} />
}
