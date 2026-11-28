'use client'

import Image from 'next/image'
import { Heart } from 'lucide-react'
import { useEffect, useState, type CSSProperties } from 'react'
import { countdownState } from '@/lib/weddings/itinerary'
import type { WeddingType } from '@/lib/types/database'

const illustrations: Record<WeddingType, string> = {
  hindu: '/illustrations/wedly-hindu.png',
  christian_catholic: '/illustrations/wedly-catholic.png',
  interfaith: '/illustrations/wedly-reception.png',
}

export default function WeddingCountdown({ date, created, initialNow, weddingType, names }: {
  date: string
  created: string
  initialNow: string
  weddingType: WeddingType
  names: [string, string]
}) {
  const [now, setNow] = useState(() => new Date(initialNow))
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(timer)
  }, [])
  const { days, progress } = countdownState(date, created, now)
  const title = days > 0 ? `${days} ${days === 1 ? 'day' : 'days'} until the wedding` : days === 0 ? 'It’s your wedding day' : 'Wedding day memories'
  // The markers touch at the centre once the wedding date arrives.
  const left = `calc(${8 + 42 * progress}% - ${progress}rem)`
  const right = `calc(${92 - 42 * progress}% + ${progress}rem)`

  return <section aria-labelledby="wedding-countdown" className="relative mb-7 overflow-hidden rounded-3xl border border-border-soft bg-linear-to-br from-primary-soft via-white to-ivory px-5 py-5 sm:px-7">
    <div aria-hidden="true" className="pointer-events-none absolute -right-3 -top-4 h-32 w-32 opacity-10 sm:right-3 sm:h-40 sm:w-40">
      <Image src={illustrations[weddingType]} alt="" fill sizes="160px" className="object-contain" />
    </div>
    <h2 id="wedding-countdown" className="relative text-xl font-semibold text-plum">{title}</h2>
    <div aria-hidden="true" className="relative mt-3 h-11">
      <div className="absolute inset-x-[8%] top-1/2 border-t border-dashed border-primary/40" />
      <Heart className="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 fill-primary-soft text-primary" />
      {[left, right].map((target, index) => (
        <div key={index}
          className="wedding-countdown-marker absolute top-1/2 z-10 grid h-8 w-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-white bg-plum text-sm font-semibold text-white shadow-sm"
          style={{ left: target, '--marker-start': index === 0 ? '8%' : '92%' } as CSSProperties}>
          {Array.from(names[index].trim())[0]?.toUpperCase() ?? '♥'}
        </div>
      ))}
    </div>
  </section>
}
