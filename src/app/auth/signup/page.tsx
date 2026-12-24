'use client'

import { Suspense, useState, useEffect } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { accountReturnPath } from '@/lib/auth/redirect'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import posthog from 'posthog-js'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'

function SignupForm() {
  const router = useRouter()
  const isVendor = usePathname() === '/auth/signup/vendor'
  const searchParams = useSearchParams()
  const returnPath = isVendor ? null : accountReturnPath(searchParams.get('returnTo'))
  const destination = isVendor ? '/vendor/get-started' : returnPath ?? '/dashboard'
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let active = true
    const checkExisting = async () => {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user || !active) return
      const { data: wedding, error } = await supabase.from('weddings')
        .select('id').limit(1).maybeSingle()
      if (!active) return
      const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
      if (profile?.role === 'vendor') router.replace('/vendor/get-started')
      else if (!error && !isVendor) router.replace(returnPath === '/onboarding' && wedding ? '/dashboard' : returnPath ?? '/dashboard')
    }
    void checkExisting()
    return () => { active = false }
  }, [router, isVendor, returnPath])

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    if (password.length < 6) {
      setError('Password must be at least 6 characters')
      setLoading(false)
      return
    }

    const supabase = createClient()
    const { data: signupData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName, account_type: isVendor ? 'vendor' : 'couple' },
        emailRedirectTo: `${window.location.origin}/auth/callback?redirect=${encodeURIComponent(destination)}`,
      },
    })

    if (authError) {
      setError(authError.message)
      setLoading(false)
      return
    }

    if (signupData.user && signupData.session) {
      posthog.identify(signupData.user.id)
      posthog.capture('user_signed_up', { auth_method: 'password', account_type: isVendor ? 'vendor' : 'couple' })

      if (isVendor) {
        const { data: enabled, error: roleError } = await supabase.rpc('register_vendor_account')
        if (roleError || !enabled) {
          setError('Could not activate the vendor account. Please try signing in.')
          setLoading(false)
          return
        }
        router.replace(destination)
      } else {
        const { data: wedding } = await supabase.from('weddings')
          .select('id').limit(1).maybeSingle()
        router.replace(returnPath === '/onboarding' && wedding ? '/dashboard' : destination)
      }
    } else {
      router.replace('/auth/check-email')
    }
    router.refresh()
  }

  const handleGoogleSignup = async () => {
    const supabase = createClient()
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?redirect=${encodeURIComponent(destination)}`,
      },
    })
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10 bg-ivory">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link href="/" className="inline-block mb-4">
            <span className="font-[family-name:var(--font-logo)] text-4xl italic font-light tracking-wide text-plum">
              PlanWedly
            </span>
          </Link>
          <h1 className="font-[family-name:var(--font-heading)] text-3xl text-plum">
            {isVendor ? 'Join PlanWedly as a vendor' : 'Create your PlanWedly account'}
          </h1>
          <p className="text-sm text-muted mt-1">
            {isVendor ? 'Create an account for your wedding business' : returnPath?.startsWith('/vendor/') ? 'Sign up to contact or save your vendor. No wedding setup required.' : 'Find vendors or start planning your wedding whenever you are ready.'}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-border-soft shadow-sm p-6 sm:p-8 space-y-5">
          <button
            onClick={handleGoogleSignup}
            className="w-full flex items-center justify-center gap-3 border border-border-soft rounded-xl px-4 py-2.5 text-sm font-medium text-ink hover:bg-primary-soft/20 transition-colors"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
            Continue with Google
          </button>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border-soft" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-white px-3 text-muted">or</span>
            </div>
          </div>

          <form onSubmit={handleSignup} className="space-y-4">
            <Input
              id="fullName"
              label="Full name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your name"
              required
            />
            <Input
              id="email"
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
            <Input
              id="password"
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              required
              minLength={6}
            />

            {error && (
              <p className="text-sm text-red-500 bg-red-50 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <Button type="submit" loading={loading} className="w-full">
              Create account
            </Button>
          </form>
        </div>

        <p className="text-center text-sm text-muted mt-6">
          Already have an account?{' '}
          <Link
            href={`/auth/login?redirect=${encodeURIComponent(destination)}`}
            className="text-primary font-medium hover:text-plum"
          >
            Sign in
          </Link>
        </p>
        <p className="text-center text-sm text-muted mt-3">
          {isVendor ? 'Looking for wedding vendors instead?' : 'Own a wedding business?'}{' '}
          <Link href={isVendor ? '/auth/signup' : '/auth/signup/vendor'} className="text-primary font-medium hover:text-plum">
            {isVendor ? 'Create a free account' : 'Join as a vendor'}
          </Link>
        </p>
      </div>
    </div>
  )
}

export default function SignupPage() {
  return <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-ivory text-muted">Loading…</div>}><SignupForm /></Suspense>
}
