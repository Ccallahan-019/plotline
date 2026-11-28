export type MediaDisplay = MovieDisplay | TvDisplay

type MediaDisplayBase = {
  backdropPath?: null | string
  overview?: null | string
  posterPath?: null | string
  releaseDate?: null | string
  runtime?: null | number
  title: string
  tmdbId?: number
  voteAverage?: number
}

type MovieDisplay = {
  mediaType: 'movie'
  runtime?: null | number
} & MediaDisplayBase

type TvDisplay = {
  episodeCount?: null | number
  mediaType: 'tv'
  seasonCount?: null | number
} & MediaDisplayBase
