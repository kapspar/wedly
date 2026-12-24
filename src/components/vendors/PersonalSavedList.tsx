'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export type PersonalSavedItem = {
  vendor_id: string
  vendor: {name: string; slug: string; city: string | null; pricing_range: string | null} | null
}

export default function PersonalSavedList({userId, initialItems, weddingId}: {
  userId: string
  initialItems: PersonalSavedItem[]
  weddingId?: string | null
}) {
  const [items, setItems] = useState(initialItems)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [added, setAdded] = useState<string[]>([])

  async function remove(vendorId: string) {
    if (busy) return
    setBusy(vendorId); setError(''); setNotice('')
    const {error: writeError} = await createClient().from('saved_vendors').delete()
      .eq('couple_id', userId).eq('vendor_id', vendorId)
    if (writeError) setError('Could not remove this vendor. Please retry.')
    else setItems(current => current.filter(item => item.vendor_id !== vendorId))
    setBusy(null)
  }

  async function addToWedding(vendorId: string) {
    if (!weddingId || busy || !window.confirm('Add this vendor to your shared wedding shortlist? Your wedding partner can see it.')) return
    setBusy(vendorId); setError(''); setNotice('')
    const {error: writeError} = await createClient().from('wedding_vendor_shortlist')
      .upsert({wedding_id:weddingId,vendor_id:vendorId}, {onConflict:'wedding_id,vendor_id',ignoreDuplicates:true})
    if (writeError) setError('Could not add this vendor to your wedding shortlist.')
    else {
      setAdded(current=>[...current,vendorId])
      setNotice('Added to your shared wedding shortlist. Refresh to see the updated list.')
    }
    setBusy(null)
  }

  if (!items.length) return <div className="rounded-xl border border-border-soft bg-white p-6">
    <p className="text-sm text-muted">No personally saved vendors yet.</p>
    <Link href="/vendors" className="mt-3 inline-block text-sm font-medium text-primary hover:underline">Browse vendors</Link>
  </div>
  return <div className="space-y-3">
    {notice && <p role="status" className="text-sm text-plum">{notice}</p>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {items.map(item=><article key={item.vendor_id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-soft bg-white p-4">
      <div className="min-w-0">
        {item.vendor ? <Link className="font-medium text-plum hover:underline" href={'/vendor/' + item.vendor.slug}>{item.vendor.name}</Link> : <p className="font-medium text-plum">Listing unavailable</p>}
        {item.vendor?.city && <p className="mt-1 text-xs text-muted">{item.vendor.city}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {weddingId && item.vendor && <button type="button" disabled={!!busy || added.includes(item.vendor_id)} onClick={()=>void addToWedding(item.vendor_id)} className="rounded-lg border border-primary/40 px-3 py-2 text-xs font-medium text-plum disabled:opacity-50">{added.includes(item.vendor_id)?'Added to shortlist':'Add to wedding shortlist'}</button>}
        <button type="button" disabled={!!busy} onClick={()=>void remove(item.vendor_id)} className="rounded-lg border border-border-soft px-3 py-2 text-xs text-muted disabled:opacity-50">Remove</button>
      </div>
    </article>)}
  </div>
}
