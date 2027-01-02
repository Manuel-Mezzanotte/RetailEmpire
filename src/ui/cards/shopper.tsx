'use client'

import { cn } from 'cn'
import type { CSSProperties } from 'react'
import { tall } from '@/shared/dress'
import type { PersonLook } from '@/shared/frame'
import { Sitter } from '../game/miniature'
import { Customer } from '../parts/portrait'

interface ShopperProps {
  readonly look: number
  /** Com'è nel negozio 3D. Senza, il ritratto è uno di quelli pronti. */
  readonly person?: PersonLook
  /** Il suo posto nel gruppo: 0 è chi fa la spesa. */
  readonly member?: number
  /** Quanto è alto il ritratto di un adulto qualsiasi, come si scrive in CSS. */
  readonly height: string
  readonly className?: string
  readonly style?: CSSProperties
}
/** Un cliente dalla vita in su, com'è nel negozio: uno alto è più alto, un bambino arriva alla spalla (AS-86). */
export function Shopper({ look, person, member = 0, height, className, style }: ShopperProps) {
  const at = cn('aspect-square', className)
  if (!person) return <Customer look={look + member} className={at} style={{ ...style, height }} />
  return <Sitter key={`${person.id} ${member}`} person={person} member={member} className={at} style={{ ...style, height: `calc(${height} * ${tall(person, member) / 1000})` }} />
}
