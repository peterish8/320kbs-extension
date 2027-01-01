import { afterEach, describe, expect, it, vi } from 'vitest'
import { GetSongSuggestionsUseCase } from './get-song-suggestions.use-case'

const reply = (body: unknown) => new Response(JSON.stringify(body))

describe('GetSongSuggestions', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('returns no songs, without crashing, when JioSaavn answers with an error', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(reply({ stationid: 'station' }))
      .mockResolvedValueOnce(reply({ stationid: 'station', error: 'No new song found for current radio.' }))
    vi.stubGlobal('fetch', fetch)

    await expect(new GetSongSuggestionsUseCase().execute({ songId: 'abc', limit: 5 })).resolves.toEqual([])
  })
})
