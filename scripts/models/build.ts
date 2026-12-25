// `npm run models`: fa costruire i modelli a Blender, con i programmi di art/ (docs/tecnica/modelli.md, 2).
//   npm run models                     tutto
//   npm run models -- furniture 001    un arredo; al posto di `furniture` va bene anche la famiglia, `shelf`
//   npm run models -- shelf 001 --blend    salva anche il file .blend, che non va in git
import { blender } from './blender'

process.exitCode = await blender('build.py', process.argv.slice(2))
