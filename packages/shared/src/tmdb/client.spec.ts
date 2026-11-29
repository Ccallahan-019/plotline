import { afterEach, describe, expect, it, vi } from 'vitest'

import { TmdbClient } from './client'

describe('TmdbClient movie certifications', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads the movie certification list', async () => {
    const fetchMock = stubTitleFetch({
      certifications: {
        US: [{ certification: 'PG-13', meaning: 'Parents strongly cautioned.', order: 3 }],
      },
    })
    const client = new TmdbClient({ accessToken: 'token' })

    const list = await client.getMovieCertifications()

    expect(requestUrl(fetchMock).pathname).toBe('/3/certification/movie/list')
    expect(list.certifications.US?.[0]?.certification).toBe('PG-13')
  })
})

describe('TmdbClient title videos', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('requests English and untagged videos with movie details', async () => {
    const fetchMock = stubTitleFetch({ id: 1, title: 'Perfect Days' })
    const client = new TmdbClient({ accessToken: 'token' })

    await client.getMovieTitleDetails(1)

    const url = requestUrl(fetchMock)
    expect(url.pathname).toBe('/3/movie/1')
    expect(url.searchParams.get('append_to_response')).toBe(
      'credits,external_ids,release_dates,videos',
    )
    expect(url.searchParams.get('include_video_language')).toBe('en,null')
  })

  it('requests English and untagged videos with series details', async () => {
    const fetchMock = stubTitleFetch({ id: 2, name: 'Severance' })
    const client = new TmdbClient({ accessToken: 'token' })

    await client.getTvTitleDetails(2)

    const url = requestUrl(fetchMock)
    expect(url.pathname).toBe('/3/tv/2')
    expect(url.searchParams.get('append_to_response')).toBe(
      'aggregate_credits,content_ratings,external_ids,videos',
    )
    expect(url.searchParams.get('include_video_language')).toBe('en,null')
  })

  it('adds a caller language ahead of English when loading title videos', async () => {
    const fetchMock = stubTitleFetch({ id: 2, results: [{ key: 'abc', site: 'YouTube' }] })
    const client = new TmdbClient({ accessToken: 'token' })

    const videos = await client.getTitleVideos('tv', 2, ['fr'])

    const url = requestUrl(fetchMock)
    expect(url.pathname).toBe('/3/tv/2/videos')
    expect(url.searchParams.get('include_video_language')).toBe('fr,en,null')
    expect(videos.results).toEqual([{ key: 'abc', site: 'YouTube' }])
  })
})

function requestUrl(fetchMock: ReturnType<typeof vi.fn>): URL {
  const input: unknown = fetchMock.mock.calls[0]?.[0]

  if (input instanceof URL) {
    return input
  }

  if (typeof input === 'string') {
    return new URL(input)
  }

  throw new Error('Expected fetch to be called with a URL')
}

function stubTitleFetch(body: unknown) {
  const fetchMock = vi.fn(async () => Response.json(body))
  vi.stubGlobal('fetch', fetchMock)

  return fetchMock
}
