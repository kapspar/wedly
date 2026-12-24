'use client'

import { termsVersion } from '@/lib/billing/live'
import { useState } from 'react'

export default function BillingActions({ live, checkout, vendorId, status, enabled, cancelAtPeriodEnd = false, periodEnd = null }: {
  vendorId: string
  status: string | null
  enabled: boolean
  live: boolean
  checkout: boolean
  cancelAtPeriodEnd?: boolean
  periodEnd?: string | null
}) {
  const [accepted,setAccepted]=useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [renewal, setRenewal] = useState(!cancelAtPeriodEnd)
  const [paidThrough, setPaidThrough] = useState(periodEnd)
  const [notice, setNotice] = useState('')
  const active = !!status && ['active', 'past_due', 'unpaid', 'incomplete', 'trialing', 'paused'].includes(status)

  async function openBilling(route: 'checkout' | 'portal', interval?: 'month' | 'year') {
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/billing/' + route, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vendorId, terms:live && accepted?termsVersion:undefined, ...(interval ? { interval } : {}) }),
      })
      const data = await response.json() as { url?: string; error?: string }
      if (!response.ok || !data.url) throw new Error(data.error ?? 'Billing could not be opened.')
      window.location.assign(data.url)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Billing unavailable.')
      setBusy(false)
    }
  }

  async function changeRenewal() {
    const next = !renewal
    if (!window.confirm(next ? 'Turn on automatic renewal at the next billing date?' : 'Turn off automatic renewal? Your Premium access continues until the current paid period ends.')) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const response = await fetch('/api/billing/renewal', {
        method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({vendorId, autoRenew:next}),
      })
      const data = await response.json() as {autoRenew?: boolean; periodEnd?: string | null; error?: string}
      if (!response.ok || typeof data.autoRenew !== 'boolean') throw new Error(data.error ?? 'Renewal settings could not be updated.')
      setRenewal(data.autoRenew)
      setPaidThrough(data.periodEnd ?? null)
      setNotice(data.autoRenew ? 'Automatic renewal is on.' : 'Automatic renewal is off. No further renewal will be charged.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Renewal settings unavailable.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-4 rounded-xl border border-border-soft bg-primary-soft/20 p-4">
      <p className="font-medium text-plum">Premium{!live && ' · Stripe test mode'}</p>
      <p className="mt-1 text-sm text-muted">$29 CAD/month or $290 CAD/year (two months free). No free trial.</p>
      <p className="mt-1 text-xs text-muted">
        {status ? `Stripe subscription: ${status.replaceAll('_', ' ')}` : 'Currently on the free plan.'}
      </p>
      {enabled && status === 'active' && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-border-soft bg-white p-3">
          <div>
            <p className="text-sm font-medium text-plum">Auto-renewal</p>
            <p className="mt-0.5 text-xs text-muted">{renewal ? 'Renews automatically at the next billing date.' : 'Ends after the current paid period.'}</p>
          </div>
          <button type="button" role="switch" aria-label="Auto-renewal" aria-checked={renewal}
            disabled={busy} onClick={() => void changeRenewal()}
            className={`min-w-[66px] rounded-full px-3 py-2 text-xs font-semibold disabled:opacity-50 ${renewal ? 'bg-plum text-white' : 'bg-gray-100 text-gray-800'}`}>
            {renewal ? 'On' : 'Off'}
          </button>
        </div>
      )}
      {status === 'active' && !renewal && (
        <p className="mt-2 text-sm text-plum">
          Cancellation scheduled{paidThrough && Number.isFinite(Date.parse(paidThrough))
            ? ' for ' + new Date(paidThrough).toLocaleDateString('en-CA', {timeZone: 'America/Toronto', year: 'numeric', month: 'short', day: 'numeric'})
            : ' at the end of this billing period'}. Turn auto-renewal back on before this date to resume renewal.
        </p>
      )}
      {!enabled || (!active && !checkout) ? (
        <p className="mt-3 text-sm text-muted">Billing is temporarily unavailable. Your free listing remains available.</p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {active ? (
            <button type="button" disabled={busy} onClick={() => void openBilling('portal')}
              className="rounded-xl border border-primary px-4 py-2 text-sm font-medium text-plum disabled:opacity-50">
              Manage billing
            </button>
          ) : (
            <>
              {live && <label className="w-full text-sm"><input type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/> I agree to the <a className="underline" href="/terms#plans" target="_blank" rel="noopener">subscription terms</a>. My selected plan renews automatically at the price shown until I turn off auto-renewal in billing settings.</label>}
              <button type="button" disabled={busy || (live && !accepted)} onClick={() => void openBilling('checkout', 'month')}
                className="rounded-xl bg-plum px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
                {live?'Subscribe · $29 CAD/month':'Test monthly checkout'}
              </button>
              <button type="button" disabled={busy || (live && !accepted)} onClick={() => void openBilling('checkout', 'year')}
                className="rounded-xl border border-primary px-4 py-2 text-sm font-medium text-plum disabled:opacity-50">
                {live?'Subscribe · $290 CAD/year':'Test annual checkout'}
              </button>
            </>
          )}
        </div>
      )}
      {busy && <p role="status" className="mt-2 text-sm text-muted">Updating billing…</p>}
      {notice && <p role="status" className="mt-2 text-sm text-plum">{notice}</p>}
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  )
}
