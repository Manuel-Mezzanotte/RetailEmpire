import { getAccounts } from '@/server'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> => getAccounts().withPlayer(request, (player) => Response.json({ player }))
export const POST = (request: Request): Promise<Response> => getAccounts().signIn(request)
export const DELETE = (request: Request): Promise<Response> => getAccounts().signOut(request)
