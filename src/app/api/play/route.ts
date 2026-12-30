import { getSaves } from '@/server'

export const dynamic = 'force-dynamic'

export const POST = (request: Request): Promise<Response> => getSaves().play(request)
export const DELETE = (request: Request): Promise<Response> => getSaves().stopPlaying(request)
