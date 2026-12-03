import { describe, expect, it } from 'vitest'
import { createMockLibrary } from '../data'
import { queryLibrary } from '../mockApi'

const library = createMockLibrary()
const titles = (query: Parameters<typeof queryLibrary>[1]) =>
  queryLibrary(library, { ...query, pageSize: 100 }).items.map((i) => i.book.title)

describe('mock de GET /library?geoMissing=', () => {
  it('olha só o país do autor (a origem da obra não é mais oferecida)', () => {
    const author = titles({ geoMissing: 'author' })
    expect(author).toEqual(
      expect.arrayContaining(['Cartas de um Farol (demo)', 'As Mil e Uma Noites']),
    )
    expect(author).not.toContain('O Processo') // Kafka tem nacionalidade; a obra sem origem não importa
    expect(titles({})).not.toHaveLength(author.length)
  })

  it('combina com os demais filtros (E)', () => {
    expect(titles({ geoMissing: 'author', status: ['Reading'] })).toEqual([])
    expect(titles({ geoMissing: 'author', q: 'mil e uma' })).toEqual(['As Mil e Uma Noites'])
  })
})
