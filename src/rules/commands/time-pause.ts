// La pausa (PA-43). Ferma tutto perché chi fa scorrere il tempo smette di chiamare `advance`; le mosse invece valgono subito (PA-44).
import { beside } from '../beside'
import { rule } from './rule'

export const timePause = rule<'time.pause'>({
  check: () => null,
  run(state, { on }) { beside(state).paused = on },
})
