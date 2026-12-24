import { handleStripe } from '@/lib/billing/webhook'
export const runtime = 'nodejs'
export async function POST(request:Request) {
  return handleStripe(request,false)
}
