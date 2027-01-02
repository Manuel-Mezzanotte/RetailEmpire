// Le miniature della mappa piatta: riquadri colorati con il nome, al posto delle immagini vere (docs/TECNICA.md, 11).
import { FURNITURE, nameOf } from '../../catalog'
import { TINTS } from '../../shared/tints'
import type { Portrait, Studio } from '../../shared/world'
import { createAddressBook } from '../../world'

const SIDE = 256

export function createStudio(): Studio {
  return createAddressBook((what, how) => Promise.resolve(new Blob([card(what, how)], { type: 'image/svg+xml' })))
}

function card(what: Portrait, how: Parameters<Studio['draw']>[1]): string {
  if ('front' in what) {
    const { color, ink } = TINTS[how.main], light = ink === 'white' ? '#ffffff' : '#103536'
    return svg(512, SIDE, `<rect width="512" height="${SIDE}" fill="#f4f5f2"/><rect x="24" y="72" width="464" height="112" rx="14" fill="${color}"/>
      <circle cx="80" cy="128" r="34" fill="${TINTS[how.second].color}"/>${words(String(what.symbol + 1), 80, 128, 30, light)}
      ${words(what.front || ' ', 294, 128, Math.min(52, 640 / Math.max(6, what.front.length)), light)}`)
  }
  // una testa e un busto, ogni persona del suo colore
  if ('person' in what) {
    const hue = (what.person.look * 47 + what.member * 90) % 360
    return svg(SIDE, SIDE, `<circle cx="128" cy="104" r="58" fill="hsl(${hue} 45% 72%)"/><path d="M52 256c0-60 30-88 76-88s76 28 76 88z" fill="hsl(${hue} 50% 45%)"/>`)
  }
  const id = 'crate' in what ? what.crate : what.model, furniture = FURNITURE.find((one) => one.id === id), lines = wrap(nameOf(id)[how.language], 16)
  const color = 'crate' in what ? '#d9a866' : furniture ? '#e8dcc6' : what.model.startsWith('structure-') ? '#d5d9dc' : '#cfe3dc'
  return svg(SIDE, SIDE, `<rect width="${SIDE}" height="${SIDE}" rx="18" fill="${color}"/>${words(furniture?.code ?? '', SIDE / 2, 60, 34, '#16282a')}
    ${lines.map((line, i) => words(line, SIDE / 2, 128 + (i - (lines.length - 1) / 2) * 30, 25, '#16282a')).join('')}`)
}

const svg = (width: number, height: number, inside: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" data-made-by="STAND_IN flat studio">${inside}</svg>`
const words = (text: string, x: number, y: number, size: number, color: string): string =>
  `<text x="${x}" y="${y}" font-family="system-ui, sans-serif" font-size="${size}" font-weight="600" fill="${color}" text-anchor="middle" dominant-baseline="central">${escape(text)}</text>`
const escape = (text: string): string => text.replace(/[&<>"]/g, (letter) => `&#${letter.charCodeAt(0)};`)

function wrap(text: string, longest: number): string[] {
  const lines = ['']
  for (const word of text.split(' ')) {
    const last = lines.length - 1
    if (lines[last] && lines[last].length + word.length + 1 > longest) lines.push(word)
    else lines[last] = lines[last] ? `${lines[last]} ${word}` : word
  }
  return lines
}
