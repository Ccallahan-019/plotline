'use client'

import { type RefCallback, useCallback, useEffect, useState } from 'react'

import {
  isPosterRevealControlTarget,
  isPosterRevealOpen,
  posterRevealCanHover,
  shouldTogglePosterReveal,
} from '../services/poster-reveal'

type PosterHeaderReveal = {
  cardRef: RefCallback<HTMLElement>
  headerRef: RefCallback<HTMLElement>
  isRevealed: boolean
}

/**
 * Hover, keyboard focus, and coarse-pointer tap for the poster reveal.
 *
 * Fine pointers still open the reveal on mouse enter and close it on mouse
 * leave. Focus inside the card opens it for keyboard users, including the
 * title link and the poster actions. A device that cannot hover toggles the
 * reveal on a tap of the poster itself; taps on buttons and links do not, and
 * a tap outside the card closes a toggled reveal.
 *
 * Mouse enter is ignored when the primary pointer cannot hover. Mobile
 * browsers otherwise leave a sticky hover that would keep the reveal open.
 *
 * @returns `cardRef` for focus tracking, `headerRef` for pointer tracking, and `isRevealed`
 */
export function usePosterHeaderReveal(): PosterHeaderReveal {
  const [card, setCard] = useState<HTMLElement | null>(null)
  const [header, setHeader] = useState<HTMLElement | null>(null)
  const [isFocusWithin, setIsFocusWithin] = useState(false)
  const [isHovered, setIsHovered] = useState(false)
  const [isToggled, setIsToggled] = useState(false)

  const cardRef = useCallback((element: HTMLElement | null) => {
    setCard(element)
  }, [])
  const headerRef = useCallback((element: HTMLElement | null) => {
    setHeader(element)
  }, [])

  useEffect(() => {
    if (card == null) {
      return
    }

    const posterCard = card

    function handleFocusIn() {
      setIsFocusWithin(true)
    }

    function handleFocusOut(event: FocusEvent) {
      const { relatedTarget } = event

      if (relatedTarget instanceof Node && posterCard.contains(relatedTarget)) {
        return
      }

      setIsFocusWithin(false)
    }

    posterCard.addEventListener('focusin', handleFocusIn)
    posterCard.addEventListener('focusout', handleFocusOut)

    return () => {
      posterCard.removeEventListener('focusin', handleFocusIn)
      posterCard.removeEventListener('focusout', handleFocusOut)
    }
  }, [card])

  useEffect(() => {
    if (header == null) {
      return
    }

    const posterHeader = header

    function handleClick(event: MouseEvent) {
      const { target } = event

      if (
        !shouldTogglePosterReveal({
          canHover: posterRevealCanHover((query) => window.matchMedia(query).matches),
          targetIsInteractive: isPosterRevealControlTarget(posterHeader, target),
          targetIsWithinHeader: target instanceof Node && posterHeader.contains(target),
        })
      ) {
        return
      }

      setIsToggled((isOpen) => !isOpen)
    }

    function handleMouseEnter() {
      if (!posterRevealCanHover((query) => window.matchMedia(query).matches)) {
        return
      }

      setIsHovered(true)
    }

    function handleMouseLeave() {
      setIsHovered(false)
    }

    posterHeader.addEventListener('click', handleClick)
    posterHeader.addEventListener('mouseenter', handleMouseEnter)
    posterHeader.addEventListener('mouseleave', handleMouseLeave)

    return () => {
      posterHeader.removeEventListener('click', handleClick)
      posterHeader.removeEventListener('mouseenter', handleMouseEnter)
      posterHeader.removeEventListener('mouseleave', handleMouseLeave)
    }
  }, [header])

  useEffect(() => {
    if (!isToggled || card == null) {
      return
    }

    const posterCard = card

    function handlePointerDown(event: PointerEvent) {
      const { target } = event

      if (target instanceof Node && posterCard.contains(target)) {
        return
      }

      setIsToggled(false)
    }

    document.addEventListener('pointerdown', handlePointerDown)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [card, isToggled])

  return {
    cardRef,
    headerRef,
    isRevealed: isPosterRevealOpen({ isFocusWithin, isHovered, isToggled }),
  }
}
