// Il processo dei salvataggi dentro la pagina, con una memoria che finisce con lei: per le pagine di sviluppo. Sta da solo perché il gioco vero
// il motore ce l'ha già nel suo processo, e non deve scaricarlo due volte.
import { after } from './clock'
import { files } from './file'
import { MemoryDisk } from './memory-disk'
import type { FromSaves, ToSaves } from './messages'
import { SavesProcess } from './process'
import { report } from './report'
import { createSiteLink } from './site'

export function startInPage({ player, window }: Extract<ToSaves, { kind: 'start' }>, send: typeof fetch, post: (message: FromSaves) => void): SavesProcess {
  return new SavesProcess({
    player, window, files, report, after, post, disk: new MemoryDisk(), site: createSiteLink(player, send, report),
    windows: () => Promise.resolve(new Set([window])), now: Date.now, uuid: () => crypto.randomUUID(), took: () => {},
  })
}
