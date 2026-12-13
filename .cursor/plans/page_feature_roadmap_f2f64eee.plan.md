---
name: Page Feature Roadmap
overview: A phased build plan for all side-nav pages under the `/dashboard` route namespace. Search at `/dashboard/search` includes Input Group, filter bar + Sheet UI, and a unified BFF supporting text search combined with genre/type/year/rating filters.
todos:
  - id: phase-0-query
    content: "Phase 0a: Add @tanstack/react-query — QueryProvider, query keys, BFF fetch helpers, GET /api routes for reads; migrate mutations to useMutation + invalidation"
    status: completed
  - id: phase-0-shared
    content: "Phase 0b: Shared Payload queries (library-items, watch-events, reviews) + reusable MediaGridItem/MediaListItem components + wire add-to-list/log-watch via TanStack Query mutations"
    status: completed
  - id: phase-0-routes
    content: "Phase 0c: Route namespace — nest all side-nav pages under src/app/dashboard/, update sidebar-menu-items.tsx + breadcrumb-routes.ts hrefs, add dashboard layout"
    status: completed
  - id: phase-1-search
    content: "Phase 1a: /dashboard/search — Input Group, filter bar (badges + Show Filters Sheet), discover/search BFF with text+genre support, results grid"
    status: completed
  - id: phase-1-library
    content: "Phase 1b: /dashboard/library (+ status/type filter routes) — useLibraryItems grid, shared LibraryList client island, thin wrapper pages"
    status: completed
  - id: phase-1-watchlist-detail
    content: "Phase 1c: /dashboard/watchlists/[slug] — watchlist detail only: sortable membership rows (dnd-kit), row actions, persist sortOrder (no challenge UI)"
    status: completed
  - id: phase-1-title-detail
    content: "Phase 1d: /dashboard/title/[mediaType]/[tmdbId] — responsive media page (desktop + mobile wireframes), Overview MVP, shared log-watch/status with Phase 1c"
    status: completed
  - id: phase-2-dashboard
    content: "Phase 2: /dashboard overview widgets + /dashboard/continue-watching + /dashboard/recent-activity — parallel useQuery + invalidation"
    status: completed
  - id: phase-3-watchlists
    content: "Phase 3: watchlist/challenge CRUD, challenge progress on watchlist detail, /dashboard/challenges/*, useWatchlistStats + stats BFF"
    status: completed
  - id: phase-4-reviews
    content: "Phase 4: /dashboard/ratings and /dashboard/reviews, hero inline rating, activity-tab composer, inline re-rate, optional rating and review in log watch"
    status: pending
  - id: phase-5-stats
    content: "Phase 5: /dashboard/stats/* pages + profile statsCache recalculation in Payload"
    status: pending
  - id: phase-6-discover
    content: "Phase 6: /dashboard/discover/trending and /dashboard/discover/upcoming (defer for-you/similar/friends)"
    status: pending
  - id: phase-7-profile
    content: "Phase 7: /dashboard/profile view/edit"
    status: pending
  - id: phase-8-9-deferred
    content: "Phase 8–9: Social + Alerts/Availability — build Payload collections first, then pages"
    status: pending
isProject: false
---

# Page-Based Feature Roadmap (Side Nav Guide)

## Current state

The side nav in [`sidebar-menu-items.tsx`](apps/plotline/src/features/navigation/side-nav/services/sidebar-menu-items.tsx) defines **8 sections and ~50 routes**. Breadcrumbs in [`breadcrumb-routes.ts`](apps/plotline/src/features/navigation/breadcrumbs/services/breadcrumb-routes.ts) mirror the same URLs — labels exist, but most routes have no `page.tsx` and 404.

**Routing convention:** All authenticated side-nav pages live under **`/dashboard/*`**. Public routes (`/`, `/sign-in`, `/sign-up`) stay at the root. BFF API routes stay at `/api/*`.

| Status      | Routes | Examples                                                     |
| ----------- | ------ | ------------------------------------------------------------ |
| **Full**    | 1      | `/dashboard/watchlists` (migrate from `/watchlists`)         |
| **Partial** | 4      | `/dashboard`, `/dashboard/watchlists/[slug]`, slug shortcuts |
| **Missing** | ~46    | Everything else in the sidebar                               |

**Backend readiness** (Payload collections already exist):

```mermaid
flowchart LR
  subgraph ready [Ready to build UI]
    Library[library-items]
    Events[watch-events]
    Watchlists[watchlists + memberships]
    Reviews[reviews]
    Media[media + TMDB]
  end
  subgraph partial [Partial backend]
    Stats[profiles.statsCache - schema only]
    Discover[TMDB search only]
    Profile[profiles - own-user only]
  end
  subgraph future [Future collections needed]
    Social[friendships + activity-items]
    Alerts[profile-media-follows]
    Avail[streaming-availability]
    Recs[recommendation-cache]
  end
  Library --> Events
  Watchlists --> Library
  Reviews --> Library
```

---

## Route namespace — all side-nav pages under `/dashboard`

### App Router structure

All side-nav pages nest under a shared dashboard layout:

```
src/app/dashboard/
  layout.tsx                    # optional shared padding/max-width; auth assumed via proxy
  page.tsx                      # Overview (/dashboard)
  continue-watching/page.tsx
  recent-activity/page.tsx
  search/page.tsx               # Phase 1a
  library/
    page.tsx                    # All Titles
    planned/page.tsx
    watching/page.tsx
    completed/page.tsx
    on-hold/page.tsx
    dropped/page.tsx
    movies/page.tsx
    tv/page.tsx
  watchlists/
    page.tsx
    new/page.tsx
    [slug]/page.tsx
  challenges/
    active/page.tsx
    completed/page.tsx
    overdue/page.tsx
    new/page.tsx
  ratings/
    page.tsx
  reviews/
    page.tsx
  stats/
    page.tsx
    history/page.tsx
    by-platform/page.tsx
    rewatches/page.tsx
    year/[year]/page.tsx
    year/all/page.tsx
    year/share/page.tsx
  discover/
    for-you/page.tsx
    similar/page.tsx
    friends/page.tsx
    upcoming/page.tsx
    trending/page.tsx
  alerts/
    following/page.tsx
    episodes/page.tsx
    releases/page.tsx
  availability/
    page.tsx
    leaving/page.tsx
    region/page.tsx
  social/
    feed/page.tsx
    find/page.tsx
    friends/activity/page.tsx
    friends/reviews/page.tsx
  profile/page.tsx
  title/[mediaType]/[tmdbId]/page.tsx   # not in sidebar; closes tracking loop
```

### Side-nav href mapping (old → new)

Update [`sidebar-menu-items.tsx`](apps/plotline/src/features/navigation/side-nav/services/sidebar-menu-items.tsx) and [`breadcrumb-routes.ts`](apps/plotline/src/features/navigation/breadcrumbs/services/breadcrumb-routes.ts) section hrefs accordingly.

| Section                             | Old href                           | New href                                               |
| ----------------------------------- | ---------------------------------- | ------------------------------------------------------ |
| Dashboard → Overview                | `/dashboard`                       | `/dashboard` (unchanged)                               |
| Dashboard → Continue Watching       | `/dashboard/continue-watching`     | `/dashboard/continue-watching` (unchanged)             |
| Dashboard → Recent Activity         | `/dashboard/recent-activity`       | `/dashboard/recent-activity` (unchanged)               |
| Library → All Titles                | `/library`                         | `/dashboard/library`                                   |
| Library → status filters            | `/library/planned`, etc.           | `/dashboard/library/planned`, etc.                     |
| Library → type filters              | `/library/movies`, `/library/tv`   | `/dashboard/library/movies`, `/dashboard/library/tv`   |
| Watchlists                          | `/watchlists`, `/watchlists/*`     | `/dashboard/watchlists`, `/dashboard/watchlists/*`     |
| Challenges                          | `/challenges/*`                    | `/dashboard/challenges/*`                              |
| Reviews & Ratings                   | `/reviews`, `/reviews/*`           | `/dashboard/ratings` (My Ratings), `/dashboard/reviews` (My Reviews) |
| Stats                               | `/stats`, `/stats/*`               | `/dashboard/stats`, `/dashboard/stats/*`               |
| Discover → Browse → **Search TMDB** | `/search`                          | **`/dashboard/search`**                                |
| Discover                            | `/discover/*`                      | `/dashboard/discover/*`                                |
| Alerts                              | `/alerts/*`                        | `/dashboard/alerts/*`                                  |
| Availability                        | `/availability`, `/availability/*` | `/dashboard/availability`, `/dashboard/availability/*` |
| Social                              | `/social/*`, `/profile`            | `/dashboard/social/*`, `/dashboard/profile`            |

### Migration tasks (Phase 0c)

1. Move existing pages (`/watchlists`, `/watchlists/[slug]`) → `src/app/dashboard/watchlists/`
2. Update all sidebar hrefs and breadcrumb `sectionHref` values to `/dashboard/...` prefixes
3. Update dynamic breadcrumb patterns (watchlist slug parent → `/dashboard/watchlists`; stats year parent → `/dashboard/stats`)
4. Update [`getTitleHref`](apps/plotline/src/features/library/utils/media-display.ts) → `/dashboard/title/${mediaType}/${tmdbId}`
5. Add temporary redirects from old top-level paths (`/watchlists` → `/dashboard/watchlists`, etc.) if any bookmarks exist
6. Confirm Clerk `proxy.ts` still treats `/dashboard/*` as protected (already covered by protected-first strategy)

---

## Data fetching strategy — TanStack Query

The existing architecture (`Browser → Clerk → BFF → Payload`) is compatible with TanStack Query. The move is **additive**, not a rewrite.

```mermaid
flowchart TB
  subgraph server [Server layer]
    RSC[Server Components]
    PayloadClient["payloadFetch (server-only)"]
    BFF["BFF route handlers /api/*"]
  end
  subgraph client [Client layer]
    Query[TanStack Query]
    Islands[Interactive client islands]
  end
  RSC --> PayloadClient
  BFF --> PayloadClient
  Islands --> Query
  Query -->|"fetch same-origin"| BFF
  RSC -->|"initialData or prefetch"| Islands
```

### Rules

| Layer              | Responsibility                                                                                             |
| ------------------ | ---------------------------------------------------------------------------------------------------------- |
| `src/lib/payload/` | Server-only Payload access (`import 'server-only'`). Single source of truth for query logic.               |
| `src/app/api/`     | BFF boundary — Clerk auth via `requireClerkUserId()`, wraps Payload calls. **All client fetches go here.** |
| TanStack Query     | Client cache, mutations, invalidation, debounce, optimistic updates. **Never imports `@/lib/payload`.**    |
| Server Components  | Initial SSR, auth redirects, static shells. Pass `initialData` to client islands where useful.             |

### What to install (Phase 0a)

- `@tanstack/react-query` (+ `@tanstack/react-query-devtools` dev-only)
- `QueryProvider` in [`layout.tsx`](apps/plotline/src/app/layout.tsx) (client wrapper component)
- Query client defaults: `staleTime` ~30s for lists, `gcTime` ~5m, retry 1 on 5xx

### File layout

```
src/
  lib/
    api/
      auth.ts              # existing — reuse in BFF handlers
      fetch-json.ts        # client-safe fetch wrapper (throws on !ok)
    payload/queries/       # server-only — called by RSC + BFF handlers
    query/
      keys.ts              # centralized query key factory
      hooks/               # useLibraryItems, useWatchlists, useTmdbSearch, etc.
  features/
    library/
      components/          # client islands that consume hooks
  app/api/
    library-items/route.ts # NEW GET — wraps getLibraryItems
    watchlists/route.ts    # NEW GET — wraps getWatchlists (migrate off direct RSC fetch)
    watch-events/route.ts  # NEW GET — wraps getWatchEvents
```

### Query key conventions

```ts
// src/lib/query/keys.ts
export const queryKeys = {
  libraryItems: (filters?: LibraryFilters) =>
    ["library-items", filters] as const,
  watchlists: (filters?: WatchlistFilters) => ["watchlists", filters] as const,
  watchlist: (slug: string) => ["watchlists", slug] as const,
  watchEvents: (filters?: EventFilters) => ["watch-events", filters] as const,
  reviews: (filters?: ReviewFilters) => ["reviews", filters] as const,
  tmdbSearch: (q: string, filters: SearchFilters, page: number) =>
    ["tmdb-search", q, filters, page] as const,
  tmdbGenres: () => ["tmdb-genres"] as const,
};
```

### Mutation + invalidation pattern

Mutations call existing POST BFF routes; on success, invalidate related keys:

| Mutation          | Invalidates                                                    |
| ----------------- | -------------------------------------------------------------- |
| `addToList`       | `libraryItems`, `watchlists`, `watchlist(slug)`                |
| `logWatch`        | `libraryItems`, `watchEvents`, `watchlists`, `watchlist(slug)`; also `reviews`, dashboard, and the open media title when the log wrote a rating |
| `createWatchlist` | `watchlists`                                                   |
| review upsert / delete | `reviews`, `libraryItems`, dashboard, and the open media title |

Use optimistic updates for status changes, log-watch, and inline rating changes (rollback on error).

### RSC vs TanStack Query — when to use which

| Use RSC (server fetch)                   | Use TanStack Query (client fetch)            |
| ---------------------------------------- | -------------------------------------------- |
| Page shell, metadata, auth redirect      | Debounced TMDB search (`/dashboard/search`)  |
| First paint with `initialData` hydration | Filter/tab switching without full navigation |
| Rarely-changing static content           | Mutations + cache invalidation               |
|                                          | Optimistic UI (mark watched, change status)  |
|                                          | Infinite scroll (activity feed, history)     |
|                                          | Background refetch after tab focus           |

**Default for new interactive features:** client island + TanStack Query. **Default for page entry:** thin RSC shell that passes `initialData` from server-only queries.

### BFF gap to close

Reads today bypass the BFF (e.g. [`watchlists/page.tsx`](apps/plotline/src/app/watchlists/page.tsx) calls `getWatchlists()` directly). TanStack Query requires **GET BFF routes** that delegate to the same server-only query functions — no duplicated Payload logic.

Priority GET routes to add in Phase 0a:

- `GET /api/library-items?status=&mediaType=`
- `GET /api/watchlists?filter=`
- `GET /api/watchlists/[slug]`
- `GET /api/watch-events?limit=&sort=`
- `GET /api/tmdb/search?q=` (already exists)

Migrate [`/dashboard/watchlists`](apps/plotline/src/app/dashboard/watchlists/page.tsx) to the hybrid pattern as the first reference implementation (after Phase 0c move from `/watchlists`).

---

## Recommended build order

Prioritize pages that unlock the **core tracking loop** first (search → add → view → log), then dashboards and extensions, then features that need new backend work last.

### Phase 0a — TanStack Query setup

**Goal:** Establish client data layer before building interactive pages.

1. Install `@tanstack/react-query` and add `QueryProvider` to root layout
2. Add `src/lib/query/keys.ts` and `src/lib/api/fetch-json.ts`
3. Add GET BFF routes that wrap server-only Payload query functions (see list above)
4. Create base hooks: `useWatchlists`, `useLibraryItems`, `useTmdbSearch`
5. Create base mutations: `useAddToList`, `useLogWatch` wrapping existing POST routes
6. Migrate `/watchlists` → `/dashboard/watchlists` (Phase 0c) + hybrid RSC shell + `WatchlistsGrid` client island with `initialData`
7. Document pattern in [`apps/plotline/README.md`](apps/plotline/README.md) Architecture section

### Phase 0b — Shared foundations (do once, reuse everywhere)

Build shared UI + data layer before page sprawl:

- **`src/lib/payload/queries/`** — add `getLibraryItems`, `getWatchEvents`, `getReviews` (REST queries against existing Payload collections; pattern matches [`get-watchlists.ts`](apps/plotline/src/lib/payload/queries/get-watchlists.ts)); consumed by BFF handlers and RSC prefetch
- **Shared components** — `MediaGridItem`, `MediaListItem`, `StatusBadge`, `EmptyState`, `TitleSearchCombobox` (client components using TanStack Query hooks)
- **Wire mutations** — `useAddToList` / `useLogWatch` calling [`POST /api/library/add-to-list`](apps/plotline/src/app/api/library/add-to-list/route.ts) and [`POST /api/library/log-watch`](apps/plotline/src/app/api/library/log-watch/route.ts) with invalidation
- **Route pattern** — one reusable list page + filter config for status/type variants under `/dashboard/library/*`; filters update query key, not full page reload

### Phase 0c — Route namespace migration

**Goal:** All side-nav hrefs and App Router pages live under `/dashboard/*` before building new routes.

See [Route namespace](#route-namespace--all-side-nav-pages-under-dashboard) section above. Block Phase 1 page work until sidebar hrefs and app directory structure match the new convention (or migrate in the same PR as Phase 1a).

---

### Phase 1 — Core library loop (highest priority)

**Goal:** User can find a title, add it, see it in their library, and log progress.

**Depends on:** Phase 0a (TanStack Query) + Phase 0b (shared components and Payload queries).

**Suggested order:** 1a → 1b → 1d → 1c (search and library unlock the tracking loop; title detail completes log-watch; watchlist detail extends list viewing).

---

**Depends on:** Phase 0a + 0b + **0c** (route namespace).

**Suggested order:** 0c → 1a → 1b → 1d → 1c.

---

#### Phase 1a — `/dashboard/search` (`phase-1-search`)

**Route:** `/dashboard/search` (sidebar: Discover → Browse → Search TMDB)

**Page layout (top to bottom):**

1. **Search input** — shadcn **Input Group** at the top
2. **Filter bar** — active-filter badges + **Show Filters** button (right-aligned)
3. **Results grid** — responsive poster grid below the filter bar

**Search input spec:**

| Element        | Spec                                                                                                                 |
| -------------- | -------------------------------------------------------------------------------------------------------------------- |
| Component      | shadcn Input Group — [`input-group.tsx`](apps/plotline/src/components/ui/input-group.tsx) (already present)          |
| Leading addon  | Search icon (`Search` from lucide-react) in `InputGroupAddon` aligned to the **start**                               |
| Input          | Controlled text field; debounced (~300ms) before firing search query                                                 |
| Trailing addon | **Clear** button in `InputGroupAddon` at the **end** — visible when query non-empty; clears input and resets results |
| Placeholder    | e.g. "Search movies and series…"                                                                                     |

**Filter bar spec (between input and grid):**

| Element             | Spec                                                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Layout              | Horizontal flex row — active filter badges on the left (wrap), **Show Filters** button `ml-auto` on the right            |
| Active badges       | One `Badge` per applied filter (removable via click/X): e.g. `Series`, `Horror`, `2010–2019`, `Rating 7–10`              |
| Show Filters button | Opens a shadcn **Sheet** (`side="right"`) — add [`sheet.tsx`](apps/plotline/src/components/ui/sheet.tsx) already present |
| Empty state         | When no filters applied, bar shows only the Show Filters button (no badges)                                              |

**Filter sheet spec (Sheet content):**

Install missing shadcn components before building:

```bash
pnpm dlx shadcn@latest add field toggle-group slider checkbox -c apps/plotline
```

All controls wrapped in **Field** / **FieldGroup** / **FieldLabel** / **FieldDescription** as applicable.

| Filter       | Component                                 | Behavior                                                                                                                                               |
| ------------ | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Media type   | **Toggle Group** (`type="single"`)        | Options: **All** / **Film** / **Series** — maps to `movie` / `tv` / unset                                                                              |
| Genre        | **Checkbox** list inside a **FieldGroup** | Multi-select TMDB genre IDs; load options from `GET /api/tmdb/genres?mediaType=` (movie + tv lists merged/deduped in UI or separate sections per type) |
| Release year | **Slider**                                | Range slider (min/max year), e.g. 1950–current year; show selected range in `FieldDescription`                                                         |
| Rating       | Two **Input** fields in a **FieldGroup**  | Min rating and max rating (0–10, step 0.5); validate min ≤ max                                                                                         |
| Actions      | Sheet footer                              | **Apply Filters** (closes sheet, triggers refetch) + **Clear all** (resets to defaults)                                                                |

**Results grid spec:**

| Element           | Spec                                                                                                                                                                                                                                                                                                                              |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Layout            | CSS grid — e.g. `grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4`                                                                                                                                                                                                                                                  |
| Grid item         | Use [`MediaGridItem`](apps/plotline/src/features/media/components/MediaGridItem.tsx) — **grid variant** of the split media card API. **Do not** create a separate `SearchResultCard` component                                                                                                                                    |
| List variant      | [`MediaListItem`](apps/plotline/src/features/media/components/MediaListItem.tsx) is for row/list layouts (library, activity feeds) — **not** used on the search results grid                                                                                                                                                      |
| Navigation        | `MediaGridItem` links via `getMediaItemDisplay()` → `getTitleHref()` → `/dashboard/title/[mediaType]/[tmdbId]`                                                                                                                                                                                                                    |
| Poster            | Shared [`MediaPoster`](apps/plotline/src/features/media/components/MediaPoster.tsx) inside `MediaGridItem` `ItemHeader` — no duplicate poster logic                                                                                                                                                                               |
| Rating badge      | **Augment `MediaGridItem` / `MediaPoster`:** optional `voteAverage?: number` on `MediaDisplay`; when present, render a `Badge` overlay in the **top-right corner** of the poster (one decimal, e.g. `8.4`); omit when undefined. Rating badge is **grid-only** (search/discover grids); list variant does not show poster overlay |
| Metadata row      | Grid subtitle via [`getMediaItemDisplay`](apps/plotline/src/features/media/services/get-media-item-display.ts) (`variant: "grid"`) — **Film** / **Series** + release year; search maps TMDB results with [`toMediaDisplayFromTmdbResult`](apps/plotline/src/features/media/services/media-display.ts)                             |
| Actions slot      | `MediaGridItem` accepts optional `actions?: ReactNode` — omit on search grid initially, or pass add-to-list button via `actions` in a fast-follow                                                                                                                                                                                 |
| Search grid usage | `SearchResultGrid` maps each result to `<MediaGridItem media={...} />` with `voteAverage` populated from TMDB `vote_average`                                                                                                                                                                                                      |

**`MediaGridItem` augmentation checklist:**

- Extend [`MediaDisplay`](apps/plotline/src/features/media/types.ts) base fields with optional `voteAverage?: number`
- Render rating `Badge` on [`MediaPoster`](apps/plotline/src/features/media/components/MediaPoster.tsx) (preferred) or `ItemHeader` wrapper — absolutely positioned top-right on poster only
- Do **not** add rating overlay to `MediaListItem` unless product asks for list-row ratings later
- Keep `MediaListItem` unchanged for Phase 1b library list layouts

**Filter data model & BFF strategy:**

TMDB `/search/multi` does not support genre/year/rating params and search results omit genres. Support **text + filters together** via a unified BFF that picks the best strategy:

```mermaid
flowchart TD
  req["GET /api/tmdb/search?q=&filters"]
  req --> hasQuery{q non-empty?}
  hasQuery -->|yes| searchMulti["search/multi"]
  hasQuery -->|no| discover["discover/movie + discover/tv"]
  searchMulti --> postFilter["Post-filter: mediaType, year, rating from result fields"]
  postFilter --> hasGenre{genreIds set?}
  hasGenre -->|yes| enrich["Batch-fetch movie/tv details for page results; filter by genre_ids"]
  hasGenre -->|no| returnResults[Return page]
  enrich --> returnResults
  discover --> discoverFilters["Apply with_genres, dates, vote_average.gte/lte, media type"]
  discoverFilters --> returnResults
```

**`SearchFilters` type** (shared):

```ts
type SearchFilters = {
  mediaType?: "movie" | "tv"; // Film / Series; omit = All
  genreIds?: number[]; // TMDB genre IDs (multi)
  yearMin?: number;
  yearMax?: number;
  ratingMin?: number;
  ratingMax?: number;
};
```

**BFF work** (extend [`/api/tmdb/search`](apps/plotline/src/app/api/tmdb/search/route.ts) or add `/api/tmdb/browse`):

| Param                    | Maps to                                                                |
| ------------------------ | ---------------------------------------------------------------------- |
| `q`                      | Text query (optional when browsing by filters only)                    |
| `mediaType`              | Filter / discover endpoint selection                                   |
| `genreIds`               | Comma-separated IDs → `with_genres` (discover) or post-filter (search) |
| `yearMin`, `yearMax`     | Discover date params / post-filter on search result dates              |
| `ratingMin`, `ratingMax` | `vote_average.gte/lte` / post-filter on `vote_average`                 |
| `page`                   | Pagination                                                             |

**Text + genre simultaneously:** When `q` and `genreIds` are both set, BFF runs `search/multi`, post-filters type/year/rating from result fields, then **enriches the current page** with lightweight TMDB detail calls to read `genre_ids` and drops non-matching items. Accept that genre filtering may yield sparse pages (optionally backfill by fetching additional search pages server-side in a follow-up).

**Text-only / filters-only:**

- **q only** → existing `searchMulti` + optional client-side type/year/rating post-filter
- **filters only, no q** → TMDB Discover (`discoverMovie` / `discoverTv`) with full server-side filters — add methods to [`TmdbClient`](packages/shared/src/tmdb/client.ts)
- **q + non-genre filters** → search + BFF post-filter (no extra TMDB calls)

**TanStack Query:**

- Extend `queryKeys.tmdbSearch(q, filters, page)` in [`keys.ts`](apps/plotline/src/lib/query/services/keys.ts)
- Replace or extend `useTmdbSearch` → `useTmdbBrowse(query, filters, page)` in `src/features/search/hooks/`
- Sheet **Apply** updates filter state → invalidates query key; badges reflect applied (not draft) filters

**Data & behavior:**

- `enabled`: `q.length >= 2` **OR** at least one filter active (browse-without-text mode)
- Loading: skeleton grid; empty query + no filters → prompt state
- No results: `EmptyState`; error: `ErrorEmpty`
- Genre list: new `GET /api/tmdb/genres` BFF wrapping TMDB `/genre/movie/list` + `/genre/tv/list` (cache aggressively — static data)

**Files:**

- `src/app/dashboard/search/page.tsx` — thin RSC shell
- `src/features/search/components/SearchPage.tsx` — client island; owns filter + query state
- `src/features/search/components/SearchInputGroup.tsx`
- `src/features/search/components/SearchFilterBar.tsx` — badges + Show Filters button
- `src/features/search/components/SearchFiltersSheet.tsx` — Sheet with Field/ToggleGroup/Checkbox/Slider/Input controls
- `src/features/search/components/SearchResultGrid.tsx` — maps TMDB results to `MediaGridItem`
- `src/features/media/components/MediaGridItem.tsx` — grid variant (search/discover grids)
- `src/features/media/components/MediaListItem.tsx` — list variant (library rows; no search grid)
- `src/features/media/components/MediaPoster.tsx` — optional rating badge overlay on poster
- `src/features/media/types.ts` — add `voteAverage` to `MediaDisplay` base
- `src/features/search/hooks/use-search-filters.ts` — applied vs draft filter state, badge labels
- `src/features/search/hooks/use-tmdb-browse.ts` — TanStack Query hook
- `src/features/search/types.ts` — `SearchFilters`, defaults
- `packages/shared/src/tmdb/client.ts` — `discoverMovie`, `discoverTv`, `getGenreLists`
- `src/app/api/tmdb/search/route.ts` — extend with filter params (or sibling `/api/tmdb/browse`)
- `src/app/api/tmdb/genres/route.ts` — genre list for checkbox UI

**Out of scope:** `/dashboard/discover/trending`, `/dashboard/discover/upcoming` (Phase 6); URL-synced filters via nuqs (optional fast-follow)

---

#### Phase 1b — `/dashboard/library` + filter routes (`phase-1-library`)

**Routes:**

- `/dashboard/library` (All Titles)
- `/dashboard/library/planned`, `/watching`, `/completed`, `/on-hold`, `/dropped`
- `/dashboard/library/movies`, `/dashboard/library/tv`

**Deliverables:**

- `src/features/library/components/LibraryList.tsx` — shared client island using `useLibraryItems(filters)`
- `src/app/dashboard/library/page.tsx` + thin wrapper pages per filter segment (each passes initial `status` / `mediaType` into `LibraryList`)
- RSC prefetch via `getLibraryItems()` for `initialData` on first paint
- Reuse `MediaListItem` for library rows, `MediaGridItem` where grid layout applies, `StatusBadge`, `EmptyState`
- Filter changes update TanStack Query key — no full page reload when switching tabs within the island
- Row click navigates to `/dashboard/title/[mediaType]/[tmdbId]` (Phase 1d)

**Route pattern:** One shared component; sidebar hrefs stay as separate routes with thin wrappers under `src/app/dashboard/library/`.

---

#### Phase 1c — Watchlist detail pages (`phase-1-watchlist-detail`)

**Scope:** **Watchlist pages only** — membership list UX on `/dashboard/watchlists/[slug]`. **Out of scope for Phase 1c:** challenge mode badges, progress bars, pacing, and `statsCache` summary (Phase 3).

**Routes:** `/dashboard/watchlists/[slug]` (serves sidebar shortcuts `/dashboard/watchlists/watchlist`, `/dashboard/watchlists/currently-watching`, etc. via slug). The watchlists index (`/dashboard/watchlists`) is already implemented separately; Phase 1c does not expand challenge or create-list flows.

**Page header (minimal):** Watchlist name, description, visibility badge, back link to `/dashboard/watchlists`. Do **not** show challenge-mode UI or stats cache cards in this phase (remove/replace the current stub stats card when building the row list).

**Layout:** **Row list** — not a poster grid. Vertical stack of membership rows (optionally grouped inside a `Card` or plain list).

**Membership row spec** (each row, left → right):

| Zone | Content |
| ---- | ------- |
| Drag handle | **Left of poster** — grip icon (`GripVertical`); only the handle initiates drag (use `@dnd-kit` sensors so row body remains clickable) |
| Poster | Small poster thumbnail (reuse poster URL helpers from [`media-display.ts`](apps/plotline/src/features/media/services/media-display.ts); similar scale to [`MediaListItem`](apps/plotline/src/features/media/components/MediaListItem.tsx) `ItemMedia`) |
| Primary text | **Title** (link to `/dashboard/title/[mediaType]/[tmdbId]`) |
| Metadata | **Release year**, **Film** / **Series** label, **Added to list** date — format `addedAt` from `watchlist-memberships` (e.g. localized short date) |
| Trailing (far right) | [`StatusBadge`](apps/plotline/src/components/utils/StatusBadge.tsx) for **library item** `status` (planned / watching / completed / on hold / dropped) |
| Trailing actions | **More actions** icon button (`MoreHorizontal` or `Ellipsis`) → shadcn **DropdownMenu** with: **Log a watch**, **Change status**, **Remove from watchlist** |

**Row component:** New `WatchlistMembershipRow` in `src/features/watchlists/components/` — do not force-fit `MediaListItem` if drag handle + trailing actions break its layout; may share poster/title helpers from `getMediaItemDisplay`.

**Drag-and-drop reorder:**

- Install **`@dnd-kit/react`** (and typical peers: `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`) in `@plotline/plotline`
- Wrap membership list in `DndContext` + `SortableContext`; each row is a `useSortable` item keyed by membership id
- On drag end: compute new order → call reorder mutation → optimistic update + rollback on error

**Persist order in database:**

- [`watchlist-memberships.sortOrder`](apps/payload/src/collections/watchlist-memberships/index.ts) already exists — use it as source of truth
- BFF: `PATCH /api/watchlists/[slug]/memberships/reorder` (or `POST .../reorder`) accepting ordered membership ids; server updates `sortOrder` (0..n-1) in a transaction or batched Payload updates scoped to profile
- `GET /api/watchlists/[slug]` (or memberships query) must return memberships **sorted by `sortOrder` asc**, then `addedAt` as tiebreaker
- Initialize `sortOrder` on membership create if not already set (Payload hook or add-to-list path)

**Dropdown actions (mutations):**

| Menu item | Behavior |
| --------- | -------- |
| Log a watch | Opens log-watch UI (sheet/dialog) or navigates to title detail — reuse `useLogWatch` / existing library log-watch form components |
| Change status | Submenu or dialog to set library item status — reuse library status mutation patterns |
| Remove from watchlist | Delete membership — new `useRemoveFromWatchlist` mutation; invalidate `watchlist(slug)` + `watchlists` |

**Other deliverables:**

- Replace stub in [`watchlists/[slug]/page.tsx`](apps/plotline/src/app/dashboard/watchlists/[slug]/page.tsx) with client island `WatchlistDetail` focused on the **sortable membership list** (remove stub “Stats cache” card; challenge UI comes in Phase 3)
- `useWatchlist(slug)` / memberships fetch with populated `libraryItem` + `media`, ordered by `sortOrder`

**Explicitly deferred to Phase 3:** `challenge.enabled` badge, progress bar, goal pacing (days left, on-track / overdue), and any `statsCache`-driven summary on this page.

**Files (additions):**

- `WatchlistMembershipList.tsx` — dnd-kit context + sortable list
- `WatchlistMembershipRow.tsx` — row layout, drag handle, dropdown
- `hooks/use-reorder-watchlist-memberships.ts`
- `hooks/use-remove-from-watchlist.ts`
- `app/api/watchlists/[slug]/memberships/reorder/route.ts` (Payload updates)

**Sidebar note:** `/dashboard/watchlists/watchlist`, `/dashboard/watchlists/currently-watching`, and `/dashboard/watchlists/custom` should **redirect or filter** to system slug pages or filtered `/dashboard/watchlists` — not separate page implementations.

---

#### Phase 1d — Media / title page (`phase-1-title-detail`)

**Route:** `/dashboard/title/[mediaType]/[tmdbId]` (not in sidebar; linked from search, library, watchlist rows)

**Design reference:** Two Plotline wireframes for the same route — implement **one responsive page** (Tailwind breakpoints, not separate routes):

| Breakpoint | Wireframe | Layout summary |
| ---------- | --------- | ---------------- |
| **`md` and up (desktop)** | Media page (e.g. *Severance*) | Full backdrop hero, poster overlap, inline action row, tabs, **two-column Overview** (main + sidebar) |
| **Below `md` (mobile)** | Mobile media page (e.g. *Perfect Days*) | Compact hero + back control, **stacked actions**, **Your rating** block, **horizontally scrolling tabs**, **single-column Overview** + Where to watch below |

Use shadcn primitives (`Tabs`, `Button`, `DropdownMenu`, `Badge`, `Card`, `ScrollArea` or overflow-x for mobile tabs).

**Page shell:**

- Breadcrumbs: dynamic parent (e.g. **Discover** / **Library** / **Watchlist name**) + title — extend [`breadcrumb-routes.ts`](apps/plotline/src/features/navigation/breadcrumbs/services/breadcrumb-routes.ts) with dynamic pattern for `/dashboard/title/[mediaType]/[tmdbId]`
- RSC shell: auth, metadata, prefetch TMDB upsert + library item when present
- Client island: `MediaTitlePage` in `src/features/media-detail/` (or `title/`)

---

**Hero section**

| Zone | Desktop (`md+`) | Mobile (`<md`) |
| ---- | --------------- | -------------- |
| Navigation | Breadcrumbs in app chrome | **Back** control (top-left, circular icon button) → `router.back()` or sensible fallback (`/dashboard/library`) |
| Backdrop | TMDB `backdrop_path` full-width still + bottom gradient | Optional subtle top band or omit large backdrop; **compact hero** — poster + text block (mobile wireframe) |
| Poster | Left-aligned, overlapping backdrop | **Square poster** left of title block in hero row |
| Type label | Small caps **TV SERIES** / **FILM** | Same |
| Title | Primary heading | Same |
| Meta line | **year** · Film/Series · seasons (TV) · certification · runtime (Film) | Same pattern (e.g. `2023 · Film · 2h 4m · PG`) |
| TV progress | Line under actions when watching (S2 · E7 · 78%) | Same, full width below actions |

**Actions (shared behavior, responsive layout)**

| Action | Desktop | Mobile |
| ------ | ------- | ------ |
| **Mark watched** | In horizontal row with other actions | **Full-width primary button** directly under hero (mobile wireframe: “Primary action goes full width under the hero”) |
| **Add to watchlist** | Same row | Second row: **half width** (or flex-1) with bookmark icon |
| **Set status** | Same row (dropdown) | Same row beside Add to watchlist (dropdown) |
| **Rate** | Outline button in action row | **Separate block** below actions: **YOUR RATING** label + 5 stars + “Rate” — stub Phase 1d, full UI Phase 4 |

All actions wire to existing mutations (`useLogWatch`, `useAddToList`, status update). Reuse [`LogWatchPopover`](apps/plotline/src/features/library/log-watch/components/popover/LogWatchPopover.tsx) / shared `MediaTitleActions` where popovers fit mobile (sheet on small screens if needed).

If title is **not in library**, hero actions should **add to library** first, then enable log-watch and status.

---

**Tab bar**

Default tab: **Overview**.

| Tab | Desktop | Mobile | Phase 1d scope |
| --- | ------- | ------ | -------------- |
| **Overview** | Yes | Yes | **MVP — build fully** |
| **Seasons** | Yes, TV only | TV only when applicable | TMDB seasons list or stub |
| **Cast & crew** | Yes | Yes (in scroll row) | Credits stub or basic list |
| **Your activity** | Yes | Yes | Watch-events stub or basic list |
| **Ratings & reviews** | Yes | Yes | Placeholder; Phase 4 |
| **Similar** | Desktop wireframe | Omitted from mobile tab strip | Placeholder; Phase 6 |

**Mobile tab UX:** Tabs **scroll horizontally** (`overflow-x-auto`, no wrap) — mobile wireframe shows Overview · Cast & crew · Your activity · Ratings & reviews in one scrollable row. Use `ScrollArea` or native overflow; active tab underline matches desktop.

**Desktop tab UX:** Standard horizontal `TabsList` (all tabs visible when space allows).

---

**Overview tab content**

**Synopsis + metadata (both breakpoints):**

- Section heading **Overview** (mobile wireframe)
- Synopsis body from TMDB / Payload `media`
- **Metadata grid** — two-column label/value grid on mobile and desktop:
  - **Film (mobile wireframe):** DIRECTOR, GENRES, RUNTIME, RELEASED, LANGUAGE
  - **TV (desktop wireframe):** CREATED BY, GENRES, EPISODES, NETWORK, STATUS
  - Map from TMDB detail response; show film vs TV field set based on `mediaType`

**Cast preview (desktop Overview main column):** circular headshots + **Full cast >** → Cast tab. Optional on mobile (cast lives primarily in Cast tab).

**Layout by breakpoint:**

| Block | Desktop (`md+`) | Mobile (`<md`) |
| ----- | --------------- | -------------- |
| Synopsis + metadata | **Main column (left)** | **Single column**, full width, stacked |
| Community ratings | **Sidebar (right)** — score, stars, vote count, optional distribution | Below metadata (stacked) or compact card; same TMDB data |
| **Where to watch** | Sidebar below community ratings | **Below Overview sections**, full width — header **Where to watch** + **region selector** (e.g. US dropdown using `profiles.preferences.region`; placeholder providers: “Stream · subscription”) — real data Phase 9 |

---

**Data & mutations**

- **Load:** `GET /api/media/[mediaType]/[tmdbId]` (or extend existing upsert flow) — returns Payload `media` + signed-in user’s `library-item` if any + memberships
- Upsert via Payload `/api/tmdb/upsert` on first visit when not cached
- Mutations: `useLogWatch`, library status update, `useAddToList`; invalidate `libraryItems`, `watchEvents`, `watchlists`, `watchlist(slug)`, media detail query key

**Shared with Phase 1c:** Extract **Mark watched / Log watch** and **Set status** into shared modules used by `WatchlistMembershipRow` dropdown and hero actions (avoid duplicating popover/dialog logic from library drawer).

**Reuse from library drawer:** [`LibraryItemDrawerPrimaryColumn`](apps/plotline/src/features/library/library-grid/components/drawer/LibraryItemDrawerPrimaryColumn.tsx) patterns for meta line, status badge, and action buttons — refactor into shared `MediaTitleActions` / `MediaTitleHero` where the drawer and full page both consume them.

---

**Files (indicative)**

- `src/app/dashboard/title/[mediaType]/[tmdbId]/page.tsx`
- `src/features/media-detail/components/MediaTitlePage.tsx`
- `src/features/media-detail/components/MediaTitleHero.tsx` — responsive desktop/mobile hero
- `src/features/media-detail/components/MediaTitleActions.tsx` — desktop row vs mobile stacked/full-width
- `src/features/media-detail/components/MediaTitleYourRating.tsx` — mobile-visible; optional hide on `md+` if desktop keeps Rate in action row
- `src/features/media-detail/components/MediaTitleTabs.tsx` — scrollable tab list on mobile
- `src/features/media-detail/components/overview/MediaOverviewTab.tsx`
- `src/features/media-detail/components/overview/MediaMetadataGrid.tsx`
- `src/features/media-detail/components/overview/MediaCommunityRatings.tsx`
- `src/features/media-detail/hooks/use-media-title-page.ts`
- `src/app/api/media/[mediaType]/[tmdbId]/route.ts` (BFF)
- Shared extractions under `src/features/library/` or `src/features/media-detail/` for log-watch + status controls

**Out of scope Phase 1d:** Full reviews tab (Phase 4), similar titles (Phase 6), streaming availability (Phase 9), challenge UI (Phase 3).

**Backend:** `library-items`, `watch-events`, `watchlist-memberships`, `media`, TMDB details endpoints. Log-watch BFF exists; media aggregate BFF is new for this page.

---

### Phase 2 — Dashboard hub

**Goal:** Login landing page shows actionable snapshots instead of placeholders.

| Order | Route                          | Work                                                                           |
| ----- | ------------------------------ | ------------------------------------------------------------------------------ |
| 2.1   | `/dashboard`                   | Summary cards via parallel `useQuery` calls; invalidate on log-watch mutations |
| 2.2   | `/dashboard/continue-watching` | `useLibraryItems({ status: 'watching' })`                                      |
| 2.3   | `/dashboard/recent-activity`   | `useWatchEvents({ limit: 20 })` — consider `useInfiniteQuery` for load-more    |

**Depends on:** Phase 0 TanStack Query setup + Phase 0b shared components.

---

### Phase 3 — Watchlist & challenge management

**Goal:** Full list CRUD, challenge list routes, and **challenge-mode UX on watchlist pages** (including progress moved out of Phase 1c).

| Order | Route(s)                                                 | Work                                                                                                                      |
| ----- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| 3.1   | `/dashboard/watchlists/new`                              | `useCreateWatchlist` mutation + form; invalidate `watchlists` key                                                         |
| 3.2   | `/dashboard/watchlists` enhancements                     | Filter tabs update `watchlists({ filter })` query key                                                                     |
| 3.3   | `/dashboard/challenges/active`, `/completed`, `/overdue` | Filter watchlists query by `challenge.enabled` + `statsCache.status`                                                      |
| 3.4   | `/dashboard/challenges/new`                              | Create challenge watchlist mutation                                                                                       |
| 3.5   | BFF                                                      | Add `GET /api/watchlists/:slug/stats` + `useWatchlistStats(slug)` hook per [`docs/architecture.md`](docs/architecture.md) |
| 3.6   | `/dashboard/watchlists/[slug]` (challenge lists)         | **Challenge progress block** above membership rows when `challenge.enabled`: progress bar, completed/remaining from `statsCache`, pacing (days left, required/day, on-track / overdue). Replace generic stats stub; compose with Phase 1c row list (do not reimplement rows) |

**Challenge detail UI spec (3.6):**

- Show **Challenge mode** badge in page header when enabled
- Progress bar from `statsCache.percentComplete` (or computed completed / total eligible)
- Summary stats: completed, in progress, remaining (from existing watchlist `statsCache`)
- Pacing fields from challenge cache: `daysRemaining`, `requiredPerDay`, `onTrack`, overdue state — per `@plotline/shared/watchlist-stats`
- Membership **row list** remains Phase 1c; Phase 3 only adds the challenge header/progress **section** above it

**Backend:** Challenge model is embedded in `watchlists` — no new collection. Stats recompute already exists in Payload hooks.

---

### Phase 4 — Ratings and reviews

**Goal:** Two side-nav pages, My Ratings and My Reviews, plus inline re-rating on the title hero and existing placeholders, a rating-and-review composer on the title activity tab, and an optional rating plus review inside log watch.

**Depends on:** Phase 1d title detail. The Payload `reviews` collection already exists (one row per profile + media).

#### Side nav

Under **Reviews & Ratings**, two links, in this order:

- **My Ratings** → `/dashboard/ratings`
- **My Reviews** → `/dashboard/reviews`

Drop **All Reviews**, **Rating Only** (`/dashboard/reviews/rated`), and **Written Reviews** (`/dashboard/reviews/written`) from [`sidebar-menu-items.tsx`](apps/plotline/src/features/navigation/side-nav/services/sidebar-menu-items.tsx) and [`breadcrumb-routes.ts`](apps/plotline/src/features/navigation/breadcrumbs/services/breadcrumb-routes.ts). Keep the section label **Reviews & Ratings**. Point `sectionHref` at `/dashboard/ratings`. No app pages exist for the old URLs, so no redirects are required unless a search finds other hrefs.

#### Data rules

User scores live only on Payload `reviews`: `rating` required, `body` optional. [`validateRating`](apps/payload/src/collections/reviews/hooks/validateRating.ts) keeps **0.5–10 in half steps**. Library items and watch events stay without a rating field.

The wireframes speak in **5 half-stars**. Store `stars * 2`. Show one decimal out of 5 (`4.5`, not `9.0`). [`RatingStars`](apps/plotline/src/components/ratings/RatingStars.tsx) already divides by 2 for display; the new interactive control uses the same conversion.

- **My Ratings** lists every review row.
- **My Reviews** lists rows whose trimmed `body` is non-empty. Those titles also appear on My Ratings.
- A rating does not create a library item. Resolving a title still upserts `media`, the same way the title page does.
- **Private** (default) and **Public** are the only composer choices. `friends` stays in the schema for Phase 8 and is not offered. A legacy `friends` row shows a Friends badge so it is not labeled Public.
- `reviews.title` stays unused. Cards use the media title.
- `watchedAt` is set from the log-watch date. Rating from the hero, activity section, or Rate something copies the library item’s `lastWatchedAt` when that exists, and otherwise leaves it empty. The card omits the watched line when it is empty.
- Removing a rating deletes the review row. Confirm only when a body exists, because the prose goes with it.
- Community figures use stored `media.voteAverage` (0–10), converted with the same `/2` rule. Do not call TMDB per row.

Pure helpers in a new `features/reviews/services/` module (documented per the services rule): star ↔ stored conversion, per-title delta (`userStars - communityStars`, signed one decimal, `±0.0` when equal), lifetime summary (count, film/TV split, your mean, community mean of titles that have `voteAverage`, crowd delta copy), review excerpt, and “has a written body”.

Crowd copy on the summary card: below / above / in line with the crowd, from the mean delta. Header counts on both pages describe the **unfiltered** population. Search, type, rating, and sort affect only the list.

#### Write path

```mermaid
flowchart TD
  hero[Hero InlineRating]
  activity[Activity composer]
  lists[Ratings list and review sheet]
  logWatch[Log watch submit]
  bff[Plotline BFF]
  helper[upsertProfileReview]
  tx[Existing log-watch transaction]
  row[(reviews row)]
  hero --> bff
  activity --> bff
  lists --> bff
  bff --> helper
  logWatch --> tx
  tx --> helper
  helper --> row
```

Add `upsertProfileReview` and `deleteProfileReview` in the payload app, scoped to the service profile, `overrideAccess: true`. Log watch calls the upsert **inside** the existing `runInPayloadTransaction` after the library-item update. Standalone edits go through new plotline BFF routes that call the same helpers via `payloadFetch`:

- `GET /api/reviews` — extend today’s route. Query: `mediaType`, `rating` (exact stored value), `q` (media title; also body on the reviews page), `sort`, `written=true|false`, pagination past the current 100-doc cap. `depth: 1` so poster, year, type, `tmdbId`, and `voteAverage` are present.
- `GET /api/reviews/summary` — unfiltered totals for the ratings cards and the reviews header line.
- `PUT /api/reviews` — upsert by `mediaId`. Rating required. Omitted `body` does not clear an existing body.
- `PATCH /api/reviews/[id]` — body, visibility, spoiler flag, rating.
- `DELETE /api/reviews/[id]`

Client mutations live in `features/reviews/hooks/` (full JSDoc) and call [`invalidateAfterReviewMutation`](apps/plotline/src/features/library/services/invalidate-library-queries.ts) (`reviews`, `library-items`, dashboard). Also invalidate the open media-title query. Inline star changes are optimistic with rollback.

#### Shared control

Add `InlineRating` next to `RatingStars`. Half-star hits, keyboard support, empty state when there is no score. `RatingStars` stays read-only for TMDB community scores and TMDB review cards.

Do not turn poster `RatingBadge`s, [`MediaCommunityRatings`](apps/plotline/src/features/media-detail/components/overview/MediaCommunityRatings.tsx), or the library/watchlist vote filters into user ratings. Those are TMDB scores.

#### My Ratings — `/dashboard/ratings`

Thin RSC shell at `src/app/dashboard/ratings/page.tsx`. Client island in `features/reviews`.

Match the ratings wireframe, using [`PageHeading`](apps/plotline/src/components/pages/PageHeading.tsx), shadcn `Card`, `ToggleGroup`, `Select`, `Input`, `Table`, `DropdownMenu`:

- Title **My ratings**. Description: “Every title you've rated, against how everyone else rated it.”
- **Rate something** opens a title-search dialog (reuse the watchlist title-search dialog pattern). Choosing a title upserts `media` if needed, then shows `InlineRating` and saves. It does not navigate away and does not add a library row.
- Summary cards, from `GET /api/reviews/summary`: titles rated (film · TV), your average out of 5, community average of the same titles, signed delta plus the crowd sentence.
- Filters: search (“Find a title”), **All / Film / TV**, sort default **Recently rated** (`updatedAt` desc). Also oldest, highest, lowest, title.
- Table columns: poster + title + year · Film/TV, your rating (`InlineRating` + one decimal), community score out of 5 and signed delta, rated date, overflow menu.
- Menu: open the title page, write or edit the review (same sheet as My Reviews), remove the rating.

#### My Reviews — `/dashboard/reviews`

Thin RSC shell at `src/app/dashboard/reviews/page.tsx`.

Match the reviews wireframe:

- Title **My reviews**. Description is the unfiltered line: `{n} reviews · {film} film · {tv} TV · {private} private`.
- **Write a review** uses the same title search, then opens the composer sheet. If that title already has a body, the sheet opens in edit mode.
- Filters: search title and body, **All / Film / TV**, **Any rating** (exact half-star from 5 down to 0.5), sort default **Newest first** (`watchedAt`, then `updatedAt`). Also oldest, highest, lowest, title.
- Cards: poster, media title, year, read-only stars + score, Film/TV badge, Public (globe) or Private (lock) badge, clamped body, `Watched {date}` when `watchedAt` is set, **Read full review**.
- Type badges on these two pages say **Film** and **TV**, matching the toggle and the activity filters. Leave `mediaTypeLabel` (“Series”) unchanged everywhere else.
- Stars on the card are not the re-rate control. Editing happens in the sheet.
- Spoiler flag: checkbox in the composer. A spoiler card hides the excerpt behind “Show spoiler”.

**Read full review** is a sheet, not a third route: stars, body, Private/Public, spoiler checkbox, save, delete.

#### Title page

[`get-media-title`](apps/plotline/src/features/media-detail/services/get-media-title.ts) / `MediaTitlePageData` gains the signed-in user’s review for that media (or null).

**Hero, quick rate only.** Replace the disabled Rate button in [`MediaTitleActions`](apps/plotline/src/features/media-detail/components/hero/MediaTitleActions.tsx) and the static [`MediaTitleYourRating`](apps/plotline/src/features/media-detail/components/hero/MediaTitleYourRating.tsx) with `InlineRating`. One click upserts the rating and leaves `body` untouched. Desktop stays in the action row; mobile stays in the block under the actions.

**Your Activity tab gets the composer.** [`MediaActivityTab`](apps/plotline/src/features/media-detail/components/activity/MediaActivityTab.tsx) today returns only the watch table, and only when events exist. Change it so a **Your rating** section always renders, including when the log is empty:

- `InlineRating` and the out-of-5 score
- Private/Public, spoiler checkbox, review body, save
- Delete, with the body confirmation
- The existing watch-event table (or the current empty copy) underneath

The **Ratings & Reviews** tab stays the TMDB community block. Public and Friends placeholders stay until Phase 8. No personal composer on that tab.

#### Replace rating placeholders

- [`DashboardRecentlyWatchedRow`](apps/plotline/src/features/dashboard/components/overview/recent-activity/DashboardRecentlyWatchedRow.tsx): the stand-in stars and `x.x / 10` / “Not Rated” become `InlineRating`. Unrated rows get empty clickable stars. Drop the “stand in” comment.
- [`ActivityRowRating`](apps/plotline/src/features/dashboard/components/activity/ActivityRowRating.tsx): where a user rating is already shown (`rated` / `reviewed`), use `InlineRating`. Do not add stars to other activity kinds.
- Leave the dashboard average stat card on its current 0–10 aggregate. Phase 5 owns stats pages.

#### Log watch

Optional, on the shared form in [`log-watch-form-schema.ts`](apps/plotline/src/features/library/log-watch/services/log-watch-form-schema.ts) so popover → dialog keeps the values.

- **Stars** on both the quick popover and the full dialog.
- **Body, Private/Public, and spoiler** only on the full dialog (`platformLayout="expanded"`).
- Prefill from the current review when the form opens.
- Empty stars mean “do not change the review.” Logging a watch without a rating never deletes one.
- A non-empty body requires a rating; block submit otherwise.
- When a rating is present, upsert in the log-watch transaction. Set `watchedAt` from the log date. If the user did not open the review fields, send no `body` so an existing review is preserved. If they edit or clear the body in the dialog, persist that edit.
- One review per submit, including a TV batch. Do not attach a rating to each episode.
- Invalidate reviews and the media-title query after a successful log that wrote a rating.

#### Tests

- Helper specs for conversion, delta, summary, excerpt, and written-body.
- Payload spec: log-watch upsert creates, updates, preserves an untouched body, and skips when no rating is sent. Same for the batch endpoint (still one review).
- `validateRating` spec for the 0.5–10 half-step rule.
- Form mapping spec: omitted rating, rating only, body without rating rejected, body edit vs untouched body.

#### Out of scope

- Friends visibility, the friends review feed, and the public Plotline reviews block on the title page (Phase 8).
- Stats routes and recomputing `statsCache` (Phase 5).
- Per-episode ratings, review headlines, and turning TMDB poster badges into user ratings.

---

### Phase 5 — Stats & insights

**Goal:** Personal analytics from watch history.

| Order | Route                                                       | Work                                                                                                                                                                                       |
| ----- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 5.1   | `/dashboard/stats`                                          | Summary dashboard — aggregate `library-items` + `watch-events`                                                                                                                             |
| 5.2   | `/dashboard/stats/history`                                  | `useInfiniteQuery` on paginated `watch-events`                                                                                                                                             |
| 5.3   | `/dashboard/stats/by-platform`                              | Group `watch-events.platform`                                                                                                                                                              |
| 5.4   | `/dashboard/stats/rewatches`                                | Filter `isRewatch` + `rewatchCount`                                                                                                                                                        |
| 5.5   | `/dashboard/stats/year/[year]`, `/dashboard/stats/year/all` | Year-filtered aggregates                                                                                                                                                                   |
| 5.6   | `/dashboard/stats/year/share`                               | Export/share card (can be static image or link)                                                                                                                                            |
| 5.7   | **Payload work**                                            | Implement profile `statsCache` recalculation (schema exists in [`stats-cache.schema.ts`](apps/payload/src/collections/profiles/stats-cache.schema.ts) but is only cleared, never computed) |

**Backend:** Queryable today via `watch-events`; profile cache is optional optimization.

---

### Phase 6 — Discover (TMDB-only subset)

**Goal:** Browse and find new titles without social/recommendation engine.

| Order | Route                          | Work                                                  |
| ----- | ------------------------------ | ----------------------------------------------------- |
| 6.1   | `/dashboard/discover/trending` | `useQuery` on new `GET /api/tmdb/trending` BFF route  |
| 6.2   | `/dashboard/discover/upcoming` | `useQuery` on new `GET /api/media/upcoming` BFF route |
| 6.3   | `/dashboard/discover/for-you`  | **Blocked** — needs `recommendation-cache` collection |
| 6.4   | `/dashboard/discover/similar`  | **Blocked** — needs similarity engine                 |
| 6.5   | `/dashboard/discover/friends`  | **Blocked** — needs `friendships`                     |

Ship 6.1–6.2 after `/dashboard/search` (Phase 1a) reuses TMDB integration patterns.

---

### Phase 7 — Profile

| Route                | Work                                                                             |
| -------------------- | -------------------------------------------------------------------------------- |
| `/dashboard/profile` | `useProfile` + `useUpdateProfile` mutations; longer `staleTime` for profile data |

Low urgency until social features matter.

---

### Phase 8 — Social (defer until backend exists)

All routes **blocked** on new Payload collections per [`apps/plotline/README.md`](apps/plotline/README.md):

| Route                                                                     | Prerequisite                          |
| ------------------------------------------------------------------------- | ------------------------------------- |
| `/dashboard/social/feed`                                                  | `activity-items` collection           |
| `/dashboard/social/friends/activity`, `/dashboard/social/friends/reviews` | `friendships` + visibility resolution |
| `/dashboard/social/find`                                                  | User discovery API                    |

**Suggested Payload-first order:** `friendships` → `activity-items` → then build feed pages.

---

### Phase 9 — Alerts & availability (defer until backend exists)

| Route                                                                                          | Prerequisite                                              |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `/dashboard/alerts/following`, `/dashboard/alerts/episodes`, `/dashboard/alerts/releases`      | `profile-media-follows` + notification delivery           |
| `/dashboard/availability`, `/dashboard/availability/leaving`, `/dashboard/availability/region` | `streaming-availability` + JustWatch/Reelgood integration |

`profiles.preferences.region` exists but provider data does not.

---

## Side-nav section summary

| Section                    | Routes | Phase                              | Backend          | TanStack Query                   |
| -------------------------- | ------ | ---------------------------------- | ---------------- | -------------------------------- |
| Route namespace            | all    | 0c                                 | —                | —                                |
| Data layer (cross-cutting) | —      | 0a                                 | Ready            | Setup + GET BFF routes           |
| Dashboard                  | 3      | 2                                  | Ready            | Parallel queries                 |
| Library (By Status / Type) | 8      | 1b                                 | Ready            | Filtered query keys              |
| My Watchlists              | 5      | 1c (detail rows) + 3 (challenge UI, CRUD) | Ready            | useWatchlist + mutations         |
| Challenges                 | 4      | 3                                  | Ready            | Filtered watchlists query + stats |
| Reviews & Ratings          | 2      | 4                                  | Ready            | useReviews + mutations           |
| Stats & Insights           | 7      | 5                                  | Partial          | useInfiniteQuery for history     |
| Discover                   | 6      | 1a (search + filters) + 6 (browse) | Partial / Future | useTmdbBrowse + genre list query |
| Alerts & Availability      | 6      | 9                                  | Future           | Deferred                         |
| Social                     | 5      | 8                                  | Future           | Deferred                         |

All route paths prefixed with `/dashboard/` except public auth/landing pages.

---

## Suggested milestone cuts

**MVP (usable tracker):** Phases 0a–0c + 1a–1d + 2 — route namespace, TanStack Query, `/dashboard/search`, library, title detail/log-watch, watchlist detail, dashboard widgets.

**Engagement layer:** Phases 3–5 — challenges, reviews, stats/year-in-review (extend query keys and BFF routes as needed).

**Growth layer:** Phases 6–7 — discover browse, profile.

**Platform layer:** Phases 8–9 — social, alerts, streaming availability (requires new Payload collections first; add query hooks alongside new BFF routes).

---

## Implementation conventions (match existing code)

- **Route namespace:** All side-nav pages under `src/app/dashboard/<segment>/page.tsx`; hrefs in [`sidebar-menu-items.tsx`](apps/plotline/src/features/navigation/side-nav/services/sidebar-menu-items.tsx) use `/dashboard/...` prefix
- **Pages:** Thin Server Components — Clerk `auth()` + redirect, optional server prefetch for `initialData`
- **Server data:** Server-only Payload client in `src/lib/payload/` — used by BFF handlers and RSC prefetch only; never imported in client components
- **Client data:** TanStack Query hooks in `src/lib/query/hooks/` — fetch same-origin `/api/*` routes only
- **BFF handlers:** All reads and writes under `src/app/api/` — delegate to shared Payload query functions in `src/lib/payload/queries/`
- **Mutations:** `useMutation` calling POST BFF routes; invalidate related query keys on success; optimistic updates for status/log-watch
- **Nav:** Register new routes only in sidebar if URL is real; consider hiding or disabling links for Phase 8–9 until backend ships to avoid 404s
- **Filter routes:** Shared client list component; sidebar hrefs map to `/dashboard/library/<filter>` wrapper pages that set initial filter props/query key
- **Title links:** Always `/dashboard/title/[mediaType]/[tmdbId]` (update `getTitleHref` in `media-display.ts`)
