import { healthResponse } from '@/server'

export const dynamic = 'force-dynamic'

export function GET(): Response {
  return healthResponse()
}
