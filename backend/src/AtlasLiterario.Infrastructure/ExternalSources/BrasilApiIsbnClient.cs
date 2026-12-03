using AtlasLiterario.Application.ExternalSources;
using AtlasLiterario.Domain.Common;
using AtlasLiterario.Domain.Enums;
using Microsoft.Extensions.Options;

namespace AtlasLiterario.Infrastructure.ExternalSources;

/// <summary>
/// BrasilAPI ISBN lookup (<c>/api/isbn/v1/{isbn}</c>), which aggregates CBL, Mercado Editorial, Open Library and Google Books.
/// Meant for Brazilian editions (prefix 978-65 / 978-85) the other two sources do not know. It only answers ISBN searches;
/// any other search type returns nothing without calling the network. The external id is the ISBN-13.
/// It has the lowest metadata priority (after Google Books and Open Library) and gives no author identity or language.
/// </summary>
public sealed class BrasilApiIsbnClient(
    HttpClient httpClient,
    IOptions<BrasilApiOptions> options,
    IExternalLookupCache cache,
    ExternalCooldown? cooldown = null) : IBookSearchProvider
{
    public const string BaseAddress = "https://brasilapi.com.br/api/isbn/v1/";
    private const string SourceName = "BrasilAPI";

    private readonly BrasilApiOptions _options = options.Value;

    public ExternalProvider Provider => ExternalProvider.BrasilApi;

    public async Task<IReadOnlyList<ExternalBookCandidate>> SearchAsync(BookSearchQuery query, CancellationToken ct)
    {
        if (query.Type != BookSearchType.Isbn)
        {
            return [];
        }

        var candidate = await GetAsync(query.Term, ct);
        return candidate is null ? [] : [candidate];
    }

    public Task<ExternalBookCandidate?> GetAsync(string externalId, CancellationToken ct)
    {
        var isbn13 = Isbn.ToIsbn13(externalId);
        if (isbn13 is null)
        {
            return Task.FromResult<ExternalBookCandidate?>(null);
        }

        return cache.GetOrCreateAsync(
            $"brasilapi:isbn:{isbn13}:{_options.Providers}",
            ExternalLookupCacheStore.EntityTtl,
            async token =>
            {
                using var document = await ExternalHttp.GetJsonAsync(httpClient, BuildUri(isbn13), SourceName, token, cooldown: cooldown);
                return document is null ? null : Parse(document.RootElement, isbn13);
            },
            ct);
    }

    private string BuildUri(string isbn13) =>
        string.IsNullOrWhiteSpace(_options.Providers)
            ? isbn13
            : $"{isbn13}?providers={Uri.EscapeDataString(_options.Providers.Trim())}";

    /// <summary>Maps the BrasilAPI body. The requested ISBN-13 is authoritative; a response without a title is ignored.</summary>
    internal static ExternalBookCandidate? Parse(System.Text.Json.JsonElement root, string requestedIsbn13)
    {
        var title = root.Str("title");
        if (title is null)
        {
            return null;
        }

        // Some providers answer with the ISBN-10; the requested ISBN-13 is the validated one we searched for.
        var isbn10 = Isbn.Normalize(root.Str("isbn")) is { } reported && Isbn.IsValidIsbn10(reported) ? reported : null;

        return new ExternalBookCandidate(
            ExternalProvider.BrasilApi,
            requestedIsbn13,
            title,
            root.Str("subtitle"),
            root.Strings("authors").Select(name => new ExternalAuthorRef(name, null)).ToList(),
            root.Str("publisher"),
            root.Prop("year") is { ValueKind: System.Text.Json.JsonValueKind.Number } year && year.TryGetInt32(out var y) && y is > 0 and < 3000 ? y : null,
            requestedIsbn13,
            isbn10,
            GoogleBooksClient.NormalizeCoverUrl(root.Str("cover_url")),
            GoogleBooksClient.StripHtml(root.Str("synopsis")),
            root.Strings("subjects").ToList(),
            null,
            null);
    }
}
