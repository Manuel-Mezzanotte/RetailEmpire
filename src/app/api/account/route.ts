import { getAccounts } from '@/server'

export const dynamic = 'force-dynamic'

export const POST = (request: Request): Promise<Response> => getAccounts().signUp(request)
