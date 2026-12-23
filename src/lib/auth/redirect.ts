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
