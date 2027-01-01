// La memoria del browser, finta: dura quanto la pagina. La usano le pagine di sviluppo e le prove, che possono dare la stessa a più finestre.
import type { Uuid } from '../shared/saves'
import { entered, type CopyFile, type Row, type Visit } from './rows'
import type { Disk, Last } from './shelf'

export class MemoryDisk implements Disk {
  readonly rows = new Map<Uuid, Row>()
  readonly files = new Map<Uuid, CopyFile>()
  readonly lasts = new Map<Uuid, Last>()
  readonly visits = new Map<string, Visit>()

  edit: Disk['edit'] = async (player, edit) => {
    const { put, files, remove } = edit([...this.rows.values()].filter((row) => row.player === player))
    for (const save of remove) {
      this.rows.delete(save)
      this.files.delete(save)
    }
    for (const row of put) this.rows.set(row.save, row)
    for (const file of files) this.files.set(file.save, file)
  }
  file: Disk['file'] = async (save) => this.files.get(save) ?? null
  setLast: Disk['setLast'] = async (last, open) => {
    for (const window of this.lasts.keys()) if (!open.has(window)) this.lasts.delete(window)
    this.lasts.set(last.window, last)
  }
  enter: Disk['enter'] = async (player, now, open) => {
    const { visits, gone } = entered(player, now, [...this.visits.values()], [...this.rows.values()], open)
    for (const visit of visits) this.visits.set(visit.player, visit)
    for (const old of gone) {
      this.visits.delete(old)
      for (const row of this.rows.values()) if (row.player === old) for (const store of [this.rows, this.files]) store.delete(row.save)
    }
  }
  wipe: Disk['wipe'] = async (player) => {
    this.visits.delete(player)
    for (const last of this.lasts.values()) if (last.player === player) this.lasts.delete(last.window)
    for (const row of this.rows.values()) if (row.player === player) for (const store of [this.rows, this.files]) store.delete(row.save)
  }
}
