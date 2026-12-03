import type { LibraryGeoMissing, LibraryItemDto } from '@/types/api'

/**
 * Opções do seletor "Dados geográficos" da biblioteca (`null` = sem filtro).
 * O país de um livro vem só do autor; a origem da obra saiu das telas (os valores `any|origin|both` do
 * contrato continuam aceitos pela API, mas não são mais oferecidos).
 */
export const GEO_MISSING_OPTIONS: ReadonlyArray<{
  value: LibraryGeoMissing | ''
  label: string
}> = [
  { value: '', label: 'Todos os livros' },
  { value: 'author', label: 'Sem país do autor' },
]

export const GEO_MISSING_VALUES: readonly LibraryGeoMissing[] = ['author']

/** Nenhum autor com nacionalidade conhecida (inclui livro sem autores cadastrados). */
export function lacksAuthorCountry(item: Pick<LibraryItemDto, 'book'>): boolean {
  return item.book.authors.every((a) => a.nationalities.length === 0)
}

/** Usada pelos mocks: o filtro de lacunas olha apenas o país do autor. */
export function matchesGeoMissing(
  item: Pick<LibraryItemDto, 'book'>,
  _filter: LibraryGeoMissing,
): boolean {
  return lacksAuthorCountry(item)
}
