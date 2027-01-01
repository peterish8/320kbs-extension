import { Endpoints } from '#common/constants'
import { ApiContextEnum } from '#common/enums'
import { useFetch } from '#common/helpers'
import { GetArtistSongsUseCase } from '#modules/artists/use-cases'
import { createSongPayload } from '#modules/songs/helpers'
import { CreateSongStationUseCase, GetSongByIdUseCase } from '#modules/songs/use-cases'
import { HTTPException } from 'hono/http-exception'
import type { IUseCase } from '#common/types'
import type { SongModel, SongSuggestionAPIResponseModel } from '#modules/songs/models'
import type { z } from 'zod'

export interface GetSongSuggestionsArgs {
  songId: string
  limit: number
}

export class GetSongSuggestionsUseCase implements IUseCase<GetSongSuggestionsArgs, z.infer<typeof SongModel>[]> {
  private readonly createSongStation: CreateSongStationUseCase

  constructor() {
    this.createSongStation = new CreateSongStationUseCase()
  }

  async execute({ songId, limit }: GetSongSuggestionsArgs) {
    const stationId = await this.createSongStation.execute(songId)

    const { data, ok } = await useFetch<z.infer<typeof SongSuggestionAPIResponseModel>>({
      endpoint: Endpoints.songs.suggestions,
      params: {
        stationid: stationId,
        k: limit
      },
      context: ApiContextEnum.ANDROID
    })

    if (!data || !ok) {
      throw new HTTPException(404, { message: `no suggestions found for the given song` })
    }

    const { stationid, ...suggestions } = data

    const radio = Object.values(suggestions)
      // A reply can hold an error message in place of songs: skip anything without one.
      .map((element) => element?.song && createSongPayload(element.song))
      .filter(Boolean)
      .slice(0, limit)

    return radio.length ? radio : this.bySameArtist(songId, limit)
  }

  // JioSaavn gives this Worker an empty radio, so the song's first artist stands in, in the song's language if possible.
  private async bySameArtist(songId: string, limit: number) {
    try {
      const [song] = await new GetSongByIdUseCase().execute({ songIds: songId })
      const artist = song.artists.primary?.[0]
      if (!artist) return []

      const { songs } = await new GetArtistSongsUseCase().execute({
        artistId: artist.id,
        page: 0,
        sortBy: 'popularity',
        sortOrder: 'desc'
      })
      const others = songs.filter((other) => other.id !== song.id)
      const sameLanguage = others.filter((other) => other.language === song.language)

      return (sameLanguage.length ? sameLanguage : others).slice(0, limit)
    } catch {
      return []
    }
  }
}
