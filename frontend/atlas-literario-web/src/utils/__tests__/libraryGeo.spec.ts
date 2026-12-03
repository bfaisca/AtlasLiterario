import { describe, expect, it } from 'vitest'
import type { BookDetailsDto } from '@/types/api'
import {
  GEO_MISSING_OPTIONS,
  GEO_MISSING_VALUES,
  lacksAuthorCountry,
  matchesGeoMissing,
} from '../libraryGeo'

const geo = { countryIso: 'BRA', countryName: 'Brasil', source: 'Wikidata', confidence: 1 } as const
function item(authors: Array<boolean>) {
  return {
    book: {
      originCountries: [],
      authors: authors.map((hasNationality, i) => ({
        id: String(i),
        name: `A${i}`,
        nationalities: hasNationality ? [{ ...geo, isVerified: false }] : [],
      })),
    } as unknown as BookDetailsDto,
  }
}

describe('lacunas geográficas da biblioteca', () => {
  it('detecta autor sem país (desconhecido, não inexistente)', () => {
    expect(lacksAuthorCountry(item([false]))).toBe(true)
    expect(lacksAuthorCountry(item([false, true]))).toBe(false) // basta um autor com país
    expect(lacksAuthorCountry(item([]))).toBe(true) // sem autores cadastrados
  })

  it('o filtro olha só o país do autor; a origem da obra não é mais oferecida', () => {
    const complete = item([true])
    const missing = item([false])
    expect([complete, missing].map((i) => matchesGeoMissing(i, 'author'))).toEqual([false, true])
    expect(GEO_MISSING_VALUES).toEqual(['author'])
    expect(GEO_MISSING_OPTIONS.map((o) => o.value)).toEqual(['', 'author'])
  })
})
