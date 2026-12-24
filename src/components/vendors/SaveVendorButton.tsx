'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Bookmark } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { accountSignupHref } from '@/lib/auth/redirect'
import posthog from 'posthog-js'
import { cn } from '@/lib/utils'

interface Props {
  vendorId: string
  vendorSlug: string
  initialSaved: boolean
  userId?: string
  weddingId?: string | null
}

export default function SaveVendorButton({ vendorId, vendorSlug, initialSaved, userId, weddingId }: Props) {
  const router = useRouter()
  const [saved, setSaved] = useState(initialSaved)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleToggle = async () => {
    if (!userId) {
      router.push(accountSignupHref('/vendor/' + vendorSlug + '#shortlist'))
      return
    }
    setLoading(true)
    setError('')
    const supabase = createClient()
    // A browsing-only account saves privately. Existing wedding members keep
    // the same shared shortlist behavior. Both writes remain governed by RLS.
    let writeError: unknown = null
    if (weddingId) {
      const result = saved
        ? await supabase.from('wedding_vendor_shortlist').delete().eq('wedding_id', weddingId).eq('vendor_id', vendorId)
        : await supabase.from('wedding_vendor_shortlist').upsert({ wedding_id: weddingId, vendor_id: vendorId }, {onConflict:'wedding_id,vendor_id',ignoreDuplicates:true})
      writeError = result.error
    } else {
      const result = saved
        ? await supabase.from('saved_vendors').delete().eq('couple_id', userId).eq('vendor_id', vendorId)
        : await supabase.from('saved_vendors').upsert({ couple_id: userId, vendor_id: vendorId }, {onConflict:'couple_id,vendor_id',ignoreDuplicates:true})
      writeError = result.error
    }
    if (writeError) setError('Could not update your saved vendors. Please retry.')
    else {
      setSaved(!saved)
      posthog.capture(saved ? 'vendor_unsaved' : 'vendor_saved', {scope: weddingId ? 'wedding' : 'personal'})
    }
    setLoading(false)
  }

  return (
    <div id="shortlist" className="scroll-mt-24">
      <button onClick={handleToggle} disabled={loading}
        aria-label={saved ? 'Remove from saved vendors' : weddingId ? 'Add to wedding shortlist' : 'Save vendor'}
        aria-pressed={saved}
        className={cn(
          'flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all',
          saved ? 'bg-rose-gold text-white' : 'border-2 border-peach-light text-charcoal/60 hover:border-rose-gold hover:text-rose-gold'
        )}
      >
        <Bookmark className="h-4 w-4" fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
        {saved ? (weddingId ? 'Shortlisted' : 'Saved') : (weddingId ? 'Shortlist' : 'Save vendor')}
      </button>
      {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  )
}
