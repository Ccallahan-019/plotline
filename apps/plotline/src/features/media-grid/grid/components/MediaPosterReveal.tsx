'use client'

import { motion } from 'motion/react'
import Image from 'next/image'

import { usePosterRevealAnimation } from '../hooks/use-poster-reveal-animation'
import { posterRevealBackdropUrl, posterRevealSynopsis } from '../services/poster-reveal'

type MediaPosterRevealProps = {
  backdropPath?: null | string
  isRevealed: boolean
  overview?: null | string
}

export function MediaPosterReveal({ backdropPath, isRevealed, overview }: MediaPosterRevealProps) {
  const backdropUrl = posterRevealBackdropUrl(backdropPath)
  const synopsis = posterRevealSynopsis(overview)
  const { fade, isBackdropMounted, rise } = usePosterRevealAnimation(isRevealed, backdropUrl)

  if (backdropUrl == null && synopsis == null) {
    return null
  }

  return (
    <motion.div
      animate={{ opacity: isRevealed ? 1 : 0 }}
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-md"
      inert={!isRevealed}
      initial={false}
      transition={fade}
    >
      {isBackdropMounted && backdropUrl != null && (
        // 600px asks for about a w1280 bitmap on a 2x screen. The slot is narrower, but a 16:9 still has to cover its height.
        <Image
          alt=""
          className="object-cover object-center"
          fill
          sizes="(max-width: 639px) 100vw, 600px"
          src={backdropUrl}
        />
      )}
      <div className="absolute inset-0 bg-black/70" />
      {synopsis && (
        <div
          aria-hidden={!isRevealed}
          className="absolute inset-0 flex flex-col justify-end px-2.5 pt-10 pb-12"
        >
          <motion.p
            animate={{ y: isRevealed ? 0 : '0.5rem' }}
            className="line-clamp-6 text-xs leading-relaxed text-pretty text-white"
            initial={false}
            transition={rise}
          >
            {synopsis}
          </motion.p>
        </div>
      )}
    </motion.div>
  )
}
