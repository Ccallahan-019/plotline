'use client'

import { type Transition, useReducedMotion } from 'motion/react'
import { useState } from 'react'

import { posterRevealMotion } from '../services/poster-reveal'

type PosterRevealAnimation = {
  fade: Transition
  isBackdropMounted: boolean
  rise: Transition
}

/**
 * Keeps the backdrop mounted after the first reveal and chooses the reveal motion.
 *
 * The still stays out of the document until the poster is revealed, so a grid does not
 * download one for every card. It stays mounted so the fade-out has an image to leave.
 * Reduced motion, and an unknown preference, snap the fade and the synopsis rise.
 *
 * @param isRevealed - Whether the poster reveal is showing
 * @param backdropUrl - Resolved backdrop URL, or `null` when the title has none
 * @returns Whether the image should render, plus the fade and rise transitions
 */
export function usePosterRevealAnimation(
  isRevealed: boolean,
  backdropUrl: null | string,
): PosterRevealAnimation {
  const [isBackdropMounted, setIsBackdropMounted] = useState(false)
  const reduceMotion = useReducedMotion()
  const { fade, rise } = posterRevealMotion(isRevealed, reduceMotion)

  if (isRevealed && backdropUrl != null && !isBackdropMounted) {
    setIsBackdropMounted(true)
  }

  return {
    fade,
    isBackdropMounted: isBackdropMounted && backdropUrl != null,
    rise,
  }
}
