type NamedCatalogOption = {
  id: number
  name: string
}

/**
 * Movie and TV watch providers as one checklist.
 *
 * A provider id that appears on both lists keeps the movie name. Rows are sorted
 * by name so the streaming filter stays in a stable order.
 *
 * @param movieProviders - Flatrate providers for films in the viewer's region
 * @param tvProviders - Flatrate providers for series in the viewer's region
 * @returns One row per provider id
 */
export function mergedWatchProviders(
  movieProviders: readonly NamedCatalogOption[],
  tvProviders: readonly NamedCatalogOption[],
): NamedCatalogOption[] {
  const providersById = new Map<number, NamedCatalogOption>()

  for (const provider of movieProviders) {
    const { id, name } = provider

    providersById.set(id, { id, name })
  }

  for (const provider of tvProviders) {
    const { id, name } = provider

    if (!providersById.has(id)) {
      providersById.set(id, { id, name })
    }
  }

  return [...providersById.values()].sort((left, right) => left.name.localeCompare(right.name))
}

/**
 * Display names for streaming badges, keyed by TMDB provider id.
 *
 * @param providers - Merged movie and TV providers
 * @returns The name shown for each selected provider
 */
export function watchProviderNameById(
  providers: readonly NamedCatalogOption[],
): Map<number, string> {
  return new Map(providers.map(({ id, name }) => [id, name]))
}
