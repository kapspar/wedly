import type { MetadataRoute } from 'next'

const origin = 'https://www.planwedly.com'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/account', '/admin', '/api', '/auth', '/budget', '/dashboard',
        '/events', '/guests', '/inquiries', '/itinerary', '/onboarding',
        '/plans/', '/rsvp/', '/saved', '/tasks', '/vendor/dashboard',
        '/vendor/get-started', '/vendors/map', '/wedding',
      ],
    },
    sitemap: new URL('/sitemap.xml', origin).href,
  }
}
