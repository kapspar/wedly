export function safeRedirect(value: string | null) {
  const base = 'https://planwedly.invalid'
  if (!value?.startsWith('/') || value.startsWith('//') || value.includes('\\') ||
      Array.from(value).some(character => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)) {
    return '/dashboard'
  }
  try {
    const parsed = new URL(value, base)
    return parsed.origin === base && !parsed.pathname.startsWith('//') ? parsed.pathname + parsed.search + parsed.hash : '/dashboard'
  } catch {
    return '/dashboard'
  }
}

// Only an exact shared-plan path can survive signup and wedding setup.
export function sharedPlanReturnPath(value: string | null | undefined): string | null {
  return typeof value === 'string' && /^\/plans\/shared\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value) ? value : null
}

export function planLoginHref(sharedToken?: string): string {
  const path = sharedPlanReturnPath(sharedToken ? '/plans/shared/' + sharedToken : null) ?? '/plans'
  return '/auth/login?redirect=' + encodeURIComponent(path)
}

// Preserve only supported account journeys when creating an account. Never
// transfer arbitrary routes, query strings or external redirects across signup.
export function accountReturnPath(value: string | null | undefined): string | null {
  if (typeof value !== 'string' || safeRedirect(value) !== value) return null
  if (sharedPlanReturnPath(value)) return value
  if (['/dashboard', '/onboarding', '/vendors', '/saved', '/inquiries'].includes(value)) return value
  const vendor = /^\/vendor\/([a-zA-Z0-9_-]+)(?:\/review|#inquiry|#shortlist)?$/.exec(value)
  if (vendor && !['get-started', 'new', 'dashboard', 'claim', 'settings'].includes(vendor[1].toLowerCase())) return value
  return null
}

export function accountSignupHref(value: string | null | undefined): string {
  if (value === '/vendor/get-started') return '/auth/signup/vendor'
  const path = accountReturnPath(value)
  return path ? '/auth/signup?returnTo=' + encodeURIComponent(path) : '/auth/signup'
}
