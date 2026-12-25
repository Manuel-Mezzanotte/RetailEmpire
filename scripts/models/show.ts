// `npm run models:show -- furniture 017`: tre immagini di un modello, senza aprire una finestra (docs/tecnica/modelli.md, 2 e 9).
//   npm run models:show -- building door    un pezzo dell'edificio
//   npm run models:show -- people           il proprietario; con il nome di un pezzo, `people hair_quiff`, ha addosso quello
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import type { ModelIndex } from '../../src/shared/models'
import { blender } from './blender'
import { ROOT } from './catalog'
import { readGlb } from './glb'
import { choices, chosen, sceneOf } from './scene'

const MODELS = path.join(ROOT, 'public/models'), words = process.argv.slice(2)
const index = JSON.parse(readFileSync(path.join(MODELS, 'index.json'), 'utf8')) as ModelIndex
const choice = chosen(index, words)
if (!choice) {
  console.error(`Quale modello? Per esempio: npm run models:show -- furniture 001. Ci sono:\n  ${choices(index).join('\n  ')}`)
  process.exit(1)
}
const file = choice.startsWith('building ') ? 'building' : choice.replace(' ', '/')
const scene = sceneOf(choice, readGlb(readFileSync(path.join(MODELS, `${file}.glb`))), words)
// ogni volta una cartella nuova, fuori dal progetto: così si confronta con l'immagine di prima
const folder = mkdtempSync(path.join(tmpdir(), 'retail-empire-models-'))
writeFileSync(path.join(folder, 'scene.json'), JSON.stringify(scene, null, 1))

process.exitCode = await blender('preview.py', [path.join(folder, 'scene.json'), folder])
if (!process.exitCode) {
  const [sides, close, far] = scene.views.map(({ name }) => path.join(folder, `${name}.png`))
  console.log(`${choice}\nI quattro lati, da sinistra: davanti, un fianco, dietro, l’altro fianco\n  ${sides}`)
  console.log(`Giocando, da 12 metri; l’ultimo a destra è la forma che si usa da lontano\n  ${close}\nGiocando, da 28 metri\n  ${far}`)
}
