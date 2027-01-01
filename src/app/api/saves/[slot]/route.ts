import { getSaves } from '@/server'

export const dynamic = 'force-dynamic'

interface Context { readonly params: Promise<{ readonly slot: string }> }

export const GET = async (request: Request, { params }: Context): Promise<Response> => getSaves().game(request, (await params).slot)
export const PUT = async (request: Request, { params }: Context): Promise<Response> => getSaves().put(request, (await params).slot)
export const DELETE = async (request: Request, { params }: Context): Promise<Response> => getSaves().erase(request, (await params).slot)
