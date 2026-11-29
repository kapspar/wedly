'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname, useRouter } from 'next/navigation'
import { useState, useEffect } from 'react'
import { Menu, X, LogOut, LayoutDashboard, User } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import posthog from 'posthog-js'
import { cn } from '@/lib/utils'
import type { UserRole } from '@/lib/types/database'

export default function Navbar() {
  const pathname = usePathname()
  const router = useRouter()
  const [menuOpen, setMenuOpen] = useState(false)
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null)
  const [role, setRole] = useState<UserRole | null>(null)
  const [isStaff, setIsStaff] = useState(false)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user: u } }) => {
      setUser(u ? { id: u.id, email: u.email ?? undefined } : null)
      if (u) {
        posthog.identify(u.id)

        supabase.rpc('is_admin').then(({ data }) => setIsStaff(data === true))
        supabase
          .from('profiles')
          .select('role')
          .eq('id', u.id)
          .single()
          .then(({ data }) => setRole(data?.role ?? null))
      }
    })
  }, [])

  const handleSignOut = async () => {
    const supabase = createClient()
    const { error } = await supabase.auth.signOut()
    if (!error) posthog.reset()
    router.push('/')
    router.refresh()
  }

  const navLinks = [
    { href: '/vendors', label: 'Vendors' },
    { href: '/traditions', label: 'Traditions' },
  ]

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + '/')

  return (
    <nav className="bg-[#FBF7FA]/95 backdrop-blur-md border-b border-[#EADCE9] sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <Link href="/" className="flex items-center gap-2.5" aria-label="PlanWedly home">
            <Image src="/brand/planwedly-logo.png" alt="" width={42} height={42} className="h-[42px] w-[42px] shrink-0 rounded-xl object-contain" priority />
            <span className="font-[family-name:var(--font-logo)] text-[1.8rem] italic font-light tracking-wide text-plum leading-none">
              PlanWedly
            </span>
          </Link>

          <div className="hidden md:flex items-center gap-6">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'text-sm font-medium transition-colors',
                  isActive(link.href)
                    ? 'text-rose-gold-dark'
                    : 'text-charcoal/70 hover:text-charcoal'
                )}
              >
                {link.label}
              </Link>
            ))}
            {user ? (
              <div className="flex items-center gap-3">
                {isStaff && (
                  <Link
                    href="/admin"
                    className="text-sm font-medium text-charcoal/70 hover:text-charcoal transition-colors"
                  >
                    Admin
                  </Link>
                )}
                <Link
                  href={isStaff ? '/admin' : role === 'vendor' ? '/vendor/dashboard' : '/dashboard'}
                  className="flex items-center gap-1.5 text-sm font-medium text-charcoal/70 hover:text-charcoal transition-colors"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Dashboard
                </Link>
                <Link href="/account/settings" className="text-sm font-medium text-charcoal/70 hover:text-charcoal transition-colors">Account settings</Link>
                <button
                  onClick={handleSignOut}
                  className="flex items-center gap-1.5 text-sm font-medium text-charcoal/70 hover:text-charcoal transition-colors"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <Link
                  href="/auth/login"
                  className="text-sm font-medium text-charcoal/70 hover:text-charcoal transition-colors"
                >
                  Log in
                </Link>
                <Link
                  href="/auth/signup"
                  className="bg-rose-gold text-white px-4 py-2 rounded-full text-sm font-medium hover:bg-rose-gold-dark transition-colors"
                >
                  Get Started
                </Link>
              </div>
            )}
          </div>

          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="md:hidden p-2 text-charcoal"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="h-6 w-6" aria-hidden="true" /> : <Menu className="h-6 w-6" aria-hidden="true" />}
          </button>
        </div>

        {menuOpen && (
          <div className="md:hidden pb-4 space-y-2">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className={cn(
                  'block px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                  isActive(link.href)
                    ? 'bg-peach-light/50 text-rose-gold-dark'
                    : 'text-charcoal/70 hover:bg-peach-light/30'
                )}
              >
                {link.label}
              </Link>
            ))}
            {user ? (
              <>
                {isStaff && (
                  <Link
                    href="/admin"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-charcoal/70 hover:bg-peach-light/30"
                  >
                    <User className="h-4 w-4" />
                    Admin
                  </Link>
                )}
                <Link
                  href={isStaff ? '/admin' : role === 'vendor' ? '/vendor/dashboard' : '/dashboard'}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-charcoal/70 hover:bg-peach-light/30"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Dashboard
                </Link>
                <Link href="/account/settings" onClick={()=>setMenuOpen(false)}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-charcoal/70 hover:bg-peach-light/30">Account settings</Link>
                <button
                  onClick={() => {
                    setMenuOpen(false)
                    handleSignOut()
                  }}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-charcoal/70 hover:bg-peach-light/30 w-full text-left"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/auth/login"
                  onClick={() => setMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg text-sm font-medium text-charcoal/70 hover:bg-peach-light/30"
                >
                  Log in
                </Link>
                <Link
                  href="/auth/signup"
                  onClick={() => setMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg text-sm font-medium bg-rose-gold text-white text-center"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        )}
      </div>
    </nav>
  )
}
