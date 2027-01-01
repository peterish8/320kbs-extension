import { afterEach, describe, expect, it, vi } from 'vitest'
import { GetSongSuggestionsUseCase } from './get-song-suggestions.use-case'

const reply = (body: unknown) => new Response(JSON.stringify(body))
const song = (id: string, language = 'tamil') => ({
  id,
  title: id,
  language,
  more_info: { artistMap: { primary_artists: [{ id: 'artist', name: 'A', image: '' }] } }
})
const emptyRadio = () =>
  vi
    .fn()
    .mockResolvedValueOnce(reply({ stationid: 'station' }))
    .mockResolvedValueOnce(reply({ stationid: 'station', error: 'No new song found for current radio.' }))

describe('GetSongSuggestions', () => {
  afterEach(() => vi.unstubAllGlobals())

  it("falls back to the first artist's songs in the same language when the radio is empty", async () => {
    const fetch = emptyRadio()
      .mockResolvedValueOnce(reply({ songs: [song('seed')] }))
      .mockResolvedValueOnce(
        reply({ topSongs: { total: 3, songs: [song('seed'), song('hindi', 'hindi'), song('other')] } })
      )
    vi.stubGlobal('fetch', fetch)

    const got = await new GetSongSuggestionsUseCase().execute({ songId: 'seed', limit: 5 })

    expect(got.map((s) => s.id)).toEqual(['other'])
  })

  it('returns no songs, without crashing, when the fallback fails too', async () => {
    vi.stubGlobal('fetch', emptyRadio().mockResolvedValueOnce(reply({})))

    await expect(new GetSongSuggestionsUseCase().execute({ songId: 'seed', limit: 5 })).resolves.toEqual([])
  })
})
