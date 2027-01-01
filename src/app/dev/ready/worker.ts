// Il processo delle regole per le pagine di sviluppo: quello vero, più le partite pronte (docs/TECNICA.md, 12).
import { openReady } from '@/ready'
import { allowReady } from '@/runtime/worker'

allowReady(openReady)
