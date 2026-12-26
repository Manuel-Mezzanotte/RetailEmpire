import { getSaves } from '@/server'

export const dynamic = 'force-dynamic'

export const POST = (request: Request): Promise<Response> => getSaves().copy(request)
