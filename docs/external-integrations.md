# Integrações externas — Atlas Literário

Todas as consultas são feitas pelo backend (`AtlasLiterario.Infrastructure/ExternalSources`), via `HttpClient` tipado (`IHttpClientFactory`) com:
- timeout de 5 s por requisição, 1 retry com backoff para 5xx/timeout (Microsoft.Extensions.Http.Resilience);
- `User-Agent: AtlasLiterario/0.1 (contato configurável)` — exigido pela política do Wikidata e recomendado pela Open Library;
- cache em `external_lookup_cache` (busca: 24 h; entidades Wikidata/Open Library: 30 dias);
- falha de uma fonte **não** derruba a busca: o resultado é parcial e registrado em log.

## Interfaces (Application)

```csharp
public interface IBookSearchProvider        // Google Books, Open Library
{
    ExternalProvider Provider { get; }
    Task<IReadOnlyList<ExternalBookCandidate>> SearchAsync(BookSearchQuery query, CancellationToken ct);
    Task<ExternalBookCandidate?> GetAsync(string externalId, CancellationToken ct);
}
public interface IAuthorIdentityResolver   // Open Library → QIDs do Wikidata
{
    Task<IReadOnlyList<ResolvedAuthor>> ResolveAuthorsAsync(ExternalBookCandidate book, CancellationToken ct);
}
public interface IGeoResolver              // Wikidata
{
    Task<IReadOnlyList<ResolvedCountry>> GetAuthorCitizenshipsAsync(string authorQid, CancellationToken ct);
    Task<IReadOnlyList<ResolvedCountry>> GetWorkOriginsAsync(string workQid, CancellationToken ct);
    Task<string?> FindWorkQidAsync(string? isbn13, string? openLibraryWorkId, string title, string? authorQid, CancellationToken ct);
}
```

## 1. Google Books (identificação/bibliografia)

- `GET https://www.googleapis.com/books/v1/volumes?q={termo}&maxResults=20&printType=books` com `intitle:`, `inauthor:`, `isbn:` conforme `type`. Chave opcional `GoogleBooks:ApiKey` (sem chave há limite menor).
- Campos: `volumeInfo.title/subtitle/authors/publisher/publishedDate/description/industryIdentifiers/imageLinks.thumbnail/language/categories`.
- Capa: forçar `https`, remover `&edge=curl`. Idioma de Google Books é o da **edição**, não o original — não preencher `OriginalLanguage` com ele.

## 2. Open Library (complemento, obras, autores)

- Busca: `GET https://openlibrary.org/search.json?q=&title=&author=&isbn=&fields=key,title,subtitle,author_name,author_key,first_publish_year,isbn,publisher,cover_i,language&limit=20`.
- Edição por ISBN: `GET /isbn/{isbn}.json` → `works[0].key`.
- Obra: `GET /works/{OLxxxW}.json` (descrição, autores).
- Autor: `GET /authors/{OLxxxA}.json` → `remote_ids.wikidata` (QID), `remote_ids.viaf`, `birth_date`.
- Capa: `https://covers.openlibrary.org/b/id/{cover_i}-L.jpg`.
- `first_publish_year` é preferido ao ano da edição para `PublicationYear` quando a obra é identificada.

## 3. Wikidata (geografia)

- Entidade: `GET https://www.wikidata.org/wiki/Special:EntityData/{QID}.json`.
- SPARQL (busca de obra): `https://query.wikidata.org/sparql?format=json&query=...`.
- Propriedades:
  - **P27** country of citizenship → `Citizenship` (usada no mapa de autores).
  - P19 place of birth → `BirthPlace` (informativa; resolver o país via P17 do local).
  - **P495** country of origin (obra) → origem literária.
  - P648 Open Library ID, P212 ISBN-13, P957 ISBN-10, P50 author, P407/P364 language of work (para `OriginalLanguage`).
  - País → ISO: **P298** (alpha-3). Sem P298, ou com P298 ausente da tabela `country` (códigos ISO 3166-3 de Estados extintos: SUN, CSK, DDR, YUG) → consultar `historical_country_mapping`; se não houver mapeamento, descartar e registrar em log (nunca inventar).
  - Particularidades conferidas no seed: o P298 `NLD` está em Q29999 (Reino dos Países Baixos), não em Q55 (mapeado via tabela histórica); Kosovo usa `XKS` no Wikidata e `XKX` no Atlas.
- Qualificadores de P27 com `end time` (P582) **não** são descartados — cidadania histórica continua válida para a obra.
- Ranks: ignorar `deprecated`; se houver `preferred`, usar apenas os preferred.
- Encontrar a obra (QID): 1) P648 = id da obra Open Library; 2) P212 do ISBN → P629 (edition of) → obra; 3) rótulo exato + P50 = autor QID. Se nada for encontrado → origem desconhecida.

## 3.1 BrasilAPI (ISBN de edições brasileiras)

- `GET https://brasilapi.com.br/api/isbn/v1/{isbn}` (ISBN-10 ou 13, com ou sem hífens; sem chave). Agrega CBL, Mercado Editorial, Open Library e Google Books; sem o parâmetro `providers` responde o provedor mais rápido. `404` = ISBN desconhecido.
- Campos usados: `title`, `subtitle`, `authors[]`, `publisher`, `synopsis`, `year`, `cover_url`, `subjects[]`. `page_count`, `dimensions`, `format`, `location` e `retail_price` são ignorados por enquanto (edições ficam para depois). A API não informa idioma: `EditionLanguage` fica nulo.
- Só atende `type=isbn`; título/autor/geral não chamam a rede. `externalId` = ISBN-13 (persistido como `BookIdentifierProvider.BrasilApi`). Sem identidade de autor (nenhum id Open Library/Wikidata): o autor é resolvido depois pelos fluxos existentes (Open Library por nome → Wikidata), e se não houver nacionalidade o livro fica em "autor sem país" para correção manual.
- Prioridade mais baixa (depois de Google Books e Open Library): só aparece quando as outras não encontram o ISBN (deduplicação por ISBN-13).
- Opção `BrasilApi__Providers` (ex.: `cbl,mercado-editorial`) restringe os provedores; vazio por padrão. O formato do parâmetro `providers` não foi verificado contra o serviço real — ative só depois de testar.
- Mesmo pipeline das demais: timeout de 4 s, 1 retry em 5xx/timeout, cache de 30 dias, pausa em 429 e falha parcial sem derrubar a busca. O fixture dos testes segue o corpo documentado, preenchido com dados de uma edição real; **não foi gravado do serviço**.

## 3.2 Sinopse automática (v1.16)

Quando o usuário não digita a descrição e o livro tem ISBN, o backend busca a sinopse pelo ISBN nas fontes, na ordem Google Books → Open Library → BrasilAPI, e usa a primeira não vazia:
- **Cadastro manual** (`POST /books`): preenche `description` vazia.
- **Edição** (`PUT /books/{id}`): só preenche se o livro **não tinha** descrição; se o usuário apagar uma existente, ela fica vazia (edição deliberada).
- **Importação** (busca externa): se a fonte escolhida não traz sinopse, pega das outras (mesmo ISBN, mesma edição).
- Melhor esforço: no máximo 6 s e nunca mais que o orçamento restante da requisição; falha ou indisponibilidade de fontes não impede o cadastro (descrição fica vazia). Texto digitado pelo usuário nunca é sobrescrito. Livros já existentes não são preenchidos retroativamente.

## 4. Consolidação e prioridade

| Campo | Prioridade |
|---|---|
| Título, subtítulo, editora, sinopse, capa | Manual > Google Books > Open Library > BrasilAPI (sinopse: a primeira fonte que tiver) |
| ISBN-13/10 | Google Books ∪ Open Library (validação de dígito verificador) |
| Ano de publicação | Manual > Open Library `first_publish_year` > Google Books |
| Autores (identidade) | Open Library (author key + QID) > nomes do Google Books |
| Nacionalidade do autor | Manual > Wikidata P27 (confidence 0.9; 0.6 se via mapeamento histórico) |
| Origem da obra | Manual > Wikidata P495 (0.9) |
| Idioma original | Manual > Wikidata P407 da obra |

Deduplicação de resultados de busca: mesma ISBN-13 ou mesma combinação título normalizado + primeiro autor normalizado → um único `BookSearchResultDto` (preferindo o que já existe no catálogo local).

## 5. Uso, limites e licenças

- Google Books: respeitar cota diária; não armazenar conteúdo além de metadados.
- Open Library: sem chave; evitar rajadas (cache + no máx. ~1 req/s por processo em lote).
- Wikidata: dados CC0; enviar User-Agent identificável; SPARQL com timeout 10 s.
- Capas: armazenamos apenas a **URL**, não a imagem (evita redistribuição). Atribuição "Dados: Google Books, Open Library, Wikidata" no rodapé do app.
- Natural Earth (GeoJSON): domínio público.

## 6. Decisões e comportamento verificado (Etapa 3)

- Google Books: chave enviada só no header `x-goog-api-key` (nunca na URL; o log de `System.Net.Http.HttpClient` fica em Warning). `GoogleBooks:Country=BR` é obrigatório: sem ele a API respondeu 403 "Cannot determine user location". Sem chave, a busca degrada para Open Library + catálogo local.
- Open Library devolve marcadores de ordenação C1 (U+0098/U+009C) em títulos; são removidos na leitura (`CleanText`).
- Wikidata é consultado via SPARQL. Resolução do país: QID na tabela de países → P298 presente na tabela → mapeamento histórico (confiança 0,6, não verificado). Relação direta: confiança 0,9.
- Identidade de autor: chave Open Library → `remote_ids` (QID Wikidata, VIAF). Sem chave, busca por nome em `search/authors.json` aceita só com correspondência exata, ≥ 20 obras e 5× mais obras que o segundo colocado; nome de uma palavra só nunca é adivinhado.
- Limitações conhecidas (resolvidas por correção manual ou `POST /books/{id}/enrich`): autores sem QID no Open Library (ex.: Orwell) ficam com nacionalidade desconhecida; importações do Google sem ISBN (ex.: uma edição de Dom Casmurro) ficam com origem desconhecida; o Wikidata informa ARG como origem de *Cem anos de solidão* (dado da fonte, não corrigido). O Wikidata teve 502 intermitentes e importações de até 13 s (orçamento de 25 s); o enriquecimento é síncrono no MVP.
