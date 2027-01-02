import type { NextApiRequest, NextApiResponse } from 'next'
import { findModel } from '@/server/models'

/**
 * Un modello 3D. Il gioco lo chiede a `/models/<impronta>/<nome>.glb`, e next.config.ts lo porta qui (src/server/models.ts).
 * Di qui passano anche i fogli delle confezioni, `packs.json`.
 * È l'unica strada fuori da src/app: a quelle di là, e a src/proxy.ts, Next 16.5.3 toglie sempre `Content-Encoding`, e il
 * browser riceverebbe un file compresso senza saperlo. Qui si scrive sulla risposta di Node, e l'intestazione resta.
 */
export default async function handler(request: NextApiRequest, response: NextApiResponse): Promise<void> {
  const [hash = '', ...name] = [request.query.path ?? []].flat()
  const { status, headers, body } = await findModel(hash, name.join('/'), request.headers['accept-encoding']?.toString())
  response.statusCode = status
  for (const [key, value] of Object.entries(headers)) response.setHeader(key, value)
  response.end(body)
}
