'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { usePathname } from 'next/navigation'
import posthog from 'posthog-js'
import { isPrivateAnalyticsPath } from '@/lib/analytics/private-links'

const CONSENT_KEY = 'planwedly-analytics-consent'

type ConsentChoice = 'accepted' | 'declined' | null

const consentChanged = 'planwedly-analytics-consent-changed'

function subscribe(listener: () => void) {
  window.addEventListener('storage', listener)
  window.addEventListener(consentChanged, listener)
  return () => {
    window.removeEventListener('storage', listener)
    window.removeEventListener(consentChanged, listener)
  }
}

function consentSnapshot(): ConsentChoice {
  try {
    const stored = window.localStorage.getItem(CONSENT_KEY)
    return stored === 'accepted' || stored === 'declined' ? stored : null
  } catch {
    return null
  }
}

export default function AnalyticsConsent() {
  const hide = isPrivateAnalyticsPath(usePathname())
  const stored = useSyncExternalStore<ConsentChoice | 'pending'>(subscribe, consentSnapshot, () => 'pending')
  const [sessionChoice, setSessionChoice] = useState<ConsentChoice>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const choice = stored === 'pending' ? null : stored ?? sessionChoice

  useEffect(() => {
    if (hide) return
    if (choice === 'accepted' && !posthog.has_opted_in_capturing()) posthog.opt_in_capturing()
    if (choice === 'declined' && !posthog.has_opted_out_capturing()) posthog.opt_out_capturing()
  }, [choice, hide])

  function choose(next: Exclude<ConsentChoice, null>) {
    try {
      window.localStorage.setItem(CONSENT_KEY, next)
      window.dispatchEvent(new Event(consentChanged))
    } catch {
      setSessionChoice(next)
    }
    setSettingsOpen(false)
    if (next === 'accepted') {
      posthog.opt_in_capturing()
      posthog.capture('$pageview')
    } else {
      posthog.opt_out_capturing()
    }
  }

  if (hide || stored === 'pending') return null

  return (
    <>
      {choice && !settingsOpen && (
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="m-3 w-fit rounded-full print:hidden sm:fixed sm:bottom-3 sm:left-3 sm:z-[100] border border-[#EADCE9] bg-white px-3 py-1.5 text-xs text-[#563454] shadow-sm hover:shadow-md"
        >
          Analytics settings
        </button>
      )}
      {(!choice || settingsOpen) && (
        <section
          role="dialog"
          aria-label="Analytics preferences"
          aria-modal="false"
          className="m-4 max-w-xl print:hidden sm:fixed sm:bottom-4 sm:left-4 sm:right-4 sm:z-[100] sm:mx-auto rounded-2xl border border-[#EADCE9] bg-white p-5 shadow-xl"
        >
          <h2 className="mb-2 text-base font-semibold text-[#563454]">Help us improve PlanWedly</h2>
          <p className="mb-4 text-sm text-gray-700">
            With your permission, we use PostHog to understand page visits and actions like vendor
            searches, profile views, and contact clicks. We do not send your form entries, names,
            or email addresses as analytics properties. You can change your choice here anytime.
          </p>
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" onClick={() => choose('declined')}
              className="rounded-full border border-[#EADCE9] px-4 py-2 text-sm text-[#563454]">
              Decline
            </button>
            <button type="button" onClick={() => choose('accepted')}
              className="rounded-full bg-[#563454] px-4 py-2 text-sm font-medium text-white">
              Accept analytics
            </button>
          </div>
        </section>
      )}
    </>
  )
}
