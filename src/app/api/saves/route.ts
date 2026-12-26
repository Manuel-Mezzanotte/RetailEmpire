import { getSaves } from '@/server'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> => getSaves().list(request)
