using AtlasLiterario.Domain.Enums;

namespace AtlasLiterario.Application.Maps;

/// <remarks>Both map types share the same geography (the citizenship of the authors); they differ only in the metric the client
/// colors by: Authors → <c>AuthorCount</c> (scale <c>MaxAuthorCount</c>), Origins ("Obras") → <c>BookCount</c> (scale <c>MaxBookCount</c>).
/// <c>TotalReadBooks</c> counts the books of the applied <c>Status</c> filter (the name is kept for compatibility; with the default it is the Read total).
/// <c>TotalAuthorCount</c> = distinct authors with a known citizenship in that set (an author with two nationalities counts once).</remarks>
public sealed record MapDataDto(
    MapType MapType,
    int TotalReadBooks,
    int ExploredCountries,
    int MaxBookCount,
    int UnknownBookCount,
    IReadOnlyList<CountryMapDatum> Countries,
    string Status,
    int MaxAuthorCount = 0,
    int TotalAuthorCount = 0);

/// <summary>Map-layer input, independent of the visual library.</summary>
/// <param name="Iso">= geoJsonId (ISO_A3).</param>
/// <param name="Name">Portuguese name.</param>
public sealed record CountryMapDatum(string Iso, string Name, Continent Continent, int BookCount, int AuthorCount);

public sealed record CountryDetailDto(
    MapType MapType,
    string Iso,
    string Name,
    Continent Continent,
    int BookCount,
    int AuthorCount,
    IReadOnlyList<CountryBookDto> Books,
    string Status,
    IReadOnlyList<CountryAuthorDto> Authors);

/// <summary>
/// Author card of the Authors-map country panel. <paramref name="Books"/> are the author's books inside the same
/// status-filtered set as the panel's <c>books</c> (same order, same user), never empty.
/// </summary>
public sealed record CountryAuthorDto(
    Guid AuthorId, string Name, string CountryIso, string CountryName, IReadOnlyList<CountryBookDto> Books);

public sealed record CountryBookDto(
    Guid LibraryItemId,
    Guid BookId,
    string Title,
    string? CoverUrl,
    IReadOnlyList<string> Authors,
    DateOnly? FinishedDate,
    int? Rating);

public sealed record CreateMapShareRequest(MapType MapType);

public sealed record MapShareDto(string Token, MapType MapType, string Url, DateTimeOffset CreatedAt);

public sealed record PublicMapDto(
    string DisplayName,
    MapType MapType,
    int TotalReadBooks,
    int ExploredCountries,
    int MaxBookCount,
    IReadOnlyList<PublicCountryMapDatum> Countries);

/// <summary>Pick&lt;CountryMapDatum, "iso" | "name" | "continent" | "bookCount"&gt;.</summary>
public sealed record PublicCountryMapDatum(string Iso, string Name, Continent Continent, int BookCount);
