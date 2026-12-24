import { createHmac, timingSafeEqual } from 'node:crypto'
export function verifySignature(body: string, signatureHeader: string, secret: string) {
  const parts = signatureHeader.split(',').map(part => part.trim())
  const timestamp = parts.find(part => part.startsWith('t='))?.slice(2)
  const signatures = parts.filter(part => part.startsWith('v1=')).map(part => part.slice(3))
  if (!timestamp || !/^\d+$/.test(timestamp) || !signatures.length) return false
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false
  const digest = createHmac('sha256', secret).update(timestamp + '.' + body).digest()
  return signatures.some(signature => {
    if (!/^[a-f0-9]{64}$/i.test(signature)) return false
    const candidate = Buffer.from(signature, 'hex')
    return candidate.length === digest.length && timingSafeEqual(candidate, digest)
  })
}
