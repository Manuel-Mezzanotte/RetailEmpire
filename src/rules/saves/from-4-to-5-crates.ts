// Dal formato 4 al 5. A mano si portano due colli (ME-58): un incarico non ha più un viaggio solo, ma un elenco, uno per collo. Chi era a metà
// strada ne aveva uno, e lo finisce così com'era; il secondo lo prende dal viaggio dopo.
//
// `carries` diceva di quale lavoro era la merce in mano mentre quello aspettava: adesso lo dice il suo viaggio. Un lavoro interrotto però non ne
// aveva più uno, e qui non si può sapere quale gli serve: la merce resta in mano, e quando tocca a lui la porta dove serve, come prima (ME-65).
import type { Plain } from './plain'

export const withCrates = (old: Plain): Plain => ({ ...old, tasks: (old.tasks as readonly Plain[]).map(withTrips) })
const withTrips = ({ id, work, who, trip, toFill }: Plain): Plain => ({ id, work, who, trips: trip === null ? [] : [trip], toFill })
