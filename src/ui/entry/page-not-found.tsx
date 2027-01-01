'use client'

import { entry } from '@/text'
import { useTexts } from '../language'
import { Button } from '../parts/button'
import { InBrowser } from '../parts/in-browser'
import { Frame } from './frame'

/** Un indirizzo che non esiste: il gioco sta tutto in uno solo, quindi da qui si va lì. */
export function PageNotFound() {
  const { words, buttons } = useTexts(entry).notFound
  return (
    <Frame>
      <InBrowser>
        <div className="flex flex-col items-start gap-4">
          <p className="text-lg">{words.nothingHere}</p>
          <Button tone="main" onClick={() => location.replace('/')}>{buttons.toGame}</Button>
        </div>
      </InBrowser>
    </Frame>
  )
}
