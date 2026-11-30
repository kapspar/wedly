const privateRoutes = [
  '/itinerary/shared',
  '/plans/shared',
  '/rsvp',
  '/wedding/join',
]

export function isPrivateAnalyticsPath(pathname: string): boolean {
  return privateRoutes.some((route) => pathname === route || pathname.startsWith(route + '/'))
}

export function analyticsUrl(value: string): string | undefined {
  try {
    const url = new URL(value)
    return isPrivateAnalyticsPath(url.pathname) ? undefined : url.origin + url.pathname
  } catch {
    return undefined
  }
}
