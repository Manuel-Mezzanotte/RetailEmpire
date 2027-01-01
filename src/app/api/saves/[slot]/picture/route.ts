import { getSaves } from '@/server'

export const dynamic = 'force-dynamic'

export const GET = async (request: Request, { params }: { readonly params: Promise<{ readonly slot: string }> }): Promise<Response> =>
  getSaves().picture(request, (await params).slot)
