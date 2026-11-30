import type { MetadataRoute } from 'next'

const origin = 'https://www.planwedly.com'

export default function sitemap(): MetadataRoute.Sitemap {
  const publicPaths = [
    '/',
    '/about',
    '/contact',
    '/privacy',
    '/terms',
    '/traditions',
    '/traditions/christian',
    '/traditions/hindu',
    '/vendors',
  ]

  return publicPaths.map((path) => ({ url: new URL(path, origin).href }))
}
