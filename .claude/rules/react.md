# React rules

React components, hooks, and the presentational modules they render through follow the rules below. Domain calculations still belong in pure helpers (see [standard-coding.md](standard-coding.md)).

## Don't set state directly inside a `useEffect` that depends on the state it sets

**Anti-pattern:**

```tsx
const [text, setText] = useState(() => formatValue(value))

useEffect(() => {
  if (handleRangeInput(text) !== value) {
    setText(formatValue(value))
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [value])
```

This reads `text` inside an effect that only lists `value` in its dependency array. Honestly listing `text` as a dependency would make the effect re-run every time `setText` fires — including from its own `setText` call — which is exactly the infinite-rerender loop the missing dependency is hiding. Suppressing `react-hooks/exhaustive-deps` to "fix" the lint error doesn't fix the underlying problem — it just hides a real staleness bug: the effect can now silently close over an outdated `text` on renders it doesn't re-run for.

**Fix: use an Effect Event.** `useEffectEvent` (React's Effect Event API) lets the effect read the latest value of `text` without treating it as reactive, so the effect's dependency array only needs to list what should actually trigger a re-sync (`value`):

```tsx
const [text, setText] = useState(() => formatValue(value))

const syncTextFromValue = useEffectEvent((nextValue: number | undefined) => {
  if (handleRangeInput(text) !== nextValue) {
    setText(formatValue(nextValue))
  }
})

useEffect(() => {
  syncTextFromValue(value)
}, [value])
```

`syncTextFromValue` always sees the latest `text` (Effect Events are non-reactive — they don't trigger the effect and don't need to be listed as a dependency), while the effect itself only re-runs when `value` changes for a reason other than the component's own edits. No `eslint-disable` needed, and `exhaustive-deps` stays enabled and meaningful.

**Rule of thumb:** if `react-hooks/exhaustive-deps` is telling you to add a dependency that would cause an infinite loop, that's a signal the effect needs an Effect Event, not a suppression comment. Never disable `exhaustive-deps` to work around this — reach for `useEffectEvent` instead.

## Follow SOLID principles when authoring code

All agents authoring code in this repo — components, hooks, server actions, resolvers, utilities — must follow SOLID. These are design heuristics, not syntax rules: they apply as much to a hook or a server action as to a class.

### Single Responsibility Principle (SRP)

A module should have one reason to change. If a component or hook mixes data fetching, business rules, and presentation, a change to any one of those forces you to touch — and re-test — all of them. Split them: the component renders, a hook loads and adapts remote state, and a pure helper owns the rule.

**Acceptable pattern:**

```tsx
// useProductUnitStock.ts — owns data fetching only
export const useProductUnitStock = (productUnitId: string) => {
  return useQuery({
    queryKey: ['product-unit-stock', productUnitId],
    queryFn: () => fetchProductUnitStock(productUnitId),
  })
}

// StockBadge.tsx — owns presentation only
export const StockBadge = ({ productUnitId }: StockBadgeProps) => {
  const { data, isError, isLoading } = useProductUnitStock(productUnitId)
  if (isLoading) return <Skeleton />
  if (isError) return <Badge tone="danger">Couldn't load stock</Badge>
  if (data == null) return <Badge tone="neutral">No stock record</Badge>
  return <Badge tone={data.quantity > 0 ? 'success' : 'warning'}>{data.quantity}</Badge>
}
```

**Anti-pattern:**

```tsx
// StockBadge.tsx — fetches, transforms business data, AND renders
export const StockBadge = ({ productUnitId }: StockBadgeProps) => {
  const [quantity, setQuantity] = useState<number | null>(null)

  useEffect(() => {
    fetch(`/api/product-unit-stock/${productUnitId}`)
      .then((res) => res.json())
      .then((data) => {
        // reorder-point business logic buried in a UI component
        const adjusted = data.quantity - data.reservedForTransfers
        setQuantity(adjusted < data.reorderPoint ? 0 : adjusted)
      })
  }, [productUnitId])

  if (quantity === null) return <Skeleton />
  return <Badge tone={quantity > 0 ? 'success' : 'warning'}>{quantity}</Badge>
}
```

Now a change to the reorder-point rule requires editing a presentation component, and the component can't be reused without dragging the fetch/transform logic along with it.

### Open/Closed Principle (OCP)

Code should be open to extension but closed to modification — adding a new case shouldn't require editing a function's existing branches, only adding to them (or better, adding a new entry in a lookup/registry). Prefer a map over a growing `if` / `switch` inside a component, and type it as `Record<Union, ...>` with the full union, so a new member fails the build until it has an entry.

**Acceptable pattern:**

```tsx
const DOCUMENT_STATUS_RENDERERS: Record<DocumentStatus, (doc: Document) => ReactNode> = {
  draft: (doc) => <DraftBadge doc={doc} />,
  submitted: (doc) => <SubmittedBadge doc={doc} />,
  approved: (doc) => <ApprovedBadge doc={doc} />,
}

export const DocumentStatusCell = ({ doc }: { doc: Document }) =>
  DOCUMENT_STATUS_RENDERERS[doc.status](doc)
```

Adding a new status means adding one entry to the map — no existing branch is touched, so there's nothing to regression-test in the existing cases.

**Anti-pattern:**

```tsx
export const DocumentStatusCell = ({ doc }: { doc: Document }) => {
  if (doc.status === 'draft') return <DraftBadge doc={doc} />
  if (doc.status === 'submitted') return <SubmittedBadge doc={doc} />
  if (doc.status === 'approved') return <ApprovedBadge doc={doc} />
  // every new status means editing this function and re-verifying every prior branch still works
  return null
}
```

### Liskov Substitution Principle (LSP)

A more specific implementation must be usable anywhere the general contract is expected, without the caller needing to know which implementation it got. Violations usually show up as a component/hook that narrows or breaks its own declared props/interface for certain inputs. Same props in, compatible result out: do not narrow accepted input, throw on values the contract allows, skip a callback the base always runs, or change the meaning of a returned value.

**Acceptable pattern:**

```tsx
type CountSheetLine = { productUnitId: string; quantity: number }

// every implementation returns the same shape and never throws for valid input —
// callers can swap strategies without changing how they consume the result
const roundToPackSize = (line: CountSheetLine, packSize: number): CountSheetLine => ({
  ...line,
  quantity: Math.round(line.quantity / packSize) * packSize,
})

const roundToWholeUnits = (line: CountSheetLine): CountSheetLine => ({
  ...line,
  quantity: Math.round(line.quantity),
})
```

**Anti-pattern:**

```tsx
// declares the same "rounding strategy" contract but silently changes behavior:
// throws instead of returning, and mutates the input instead of returning a new object
const roundToPackSize = (line: CountSheetLine, packSize: number): CountSheetLine => {
  if (packSize <= 0) throw new Error('invalid pack size') // other strategies never throw
  line.quantity = Math.round(line.quantity / packSize) * packSize // mutates caller's object
  return line
}
```

A caller that iterates over rounding strategies generically will crash or get unexpected mutation on this one, even though its type signature matches the others.

### Interface Segregation Principle (ISP)

Don't force a component/hook to depend on props or an interface wider than what it actually uses. Wide, do-everything prop types couple unrelated call sites together and make it unclear what a component actually needs to render.

**Acceptable pattern:**

```tsx
type QuantityCellProps = { quantity: number; uom: string }

export const QuantityCell = ({ quantity, uom }: QuantityCellProps) => (
  <span>
    {quantity} {uom}
  </span>
)

// caller narrows the full row down to only what QuantityCell needs
<QuantityCell quantity={row.quantity} uom={row.productUnit.uom} />
```

**Anti-pattern:**

```tsx
// takes the entire count-sheet-line row even though it only ever reads two fields
type QuantityCellProps = { line: CountSheetLine }

export const QuantityCell = ({ line }: QuantityCellProps) => (
  <span>
    {line.quantity} {line.productUnit.uom}
  </span>
)
```

Every caller now has to assemble a full `CountSheetLine` just to render a quantity, and `QuantityCell` breaks any time an unrelated field on `CountSheetLine` changes shape.

### Dependency Inversion Principle (DIP)

Depend on an abstraction (a passed-in function, a hook interface, a service type), not directly on a concrete low-level implementation. This is what makes code testable and swappable — e.g. a server action calling a data-access function it receives rather than importing a specific ORM call inline everywhere it's used.

**Acceptable pattern:**

```tsx
type StockRepository = {
  getQuantity: (productUnitId: string) => Promise<number>
}

// depends on the StockRepository abstraction, not on Payload directly
export const buildStockSummary = async (productUnitId: string, repo: StockRepository) => {
  const quantity = await repo.getQuantity(productUnitId)
  return { productUnitId, quantity }
}

// production wiring provides the concrete implementation
const payloadStockRepository: StockRepository = {
  getQuantity: (id) =>
    payload.findByID({ collection: 'product-unit-stock', id }).then((doc) => doc.quantity),
}
```

`buildStockSummary` can be unit-tested with a fake `StockRepository` and has no idea Payload exists.

**Anti-pattern:**

```tsx
// directly depends on the concrete Payload Local API call
export const buildStockSummary = async (productUnitId: string) => {
  const doc = await payload.findByID({ collection: 'product-unit-stock', id: productUnitId })
  return { productUnitId, quantity: doc.quantity }
}
```

This can't be unit-tested without a real (or heavily mocked) Payload instance, and swapping the data source means editing every call site instead of swapping one wiring point.

**In presentational components**, the same principle means depending on props and callbacks, not on a concrete fetcher, mutation hook, router, or store. The parent or a feature hook is the edge that binds those details, so the component can render in a test, a story, or another screen with a different action behind the same callback.

```tsx
// ❌ BAD — the row cannot render without the delete mutation
export function WatchlistRow({ watchlist }: { watchlist: WatchlistSummary }) {
  const { mutate } = useDeleteWatchlist()

  function handleRemove() {
    mutate(watchlist.id)
  }

  return <Button onClick={handleRemove}>Remove</Button>
}

// ✅ GOOD — the row depends on an action; the parent supplies the mutation
type WatchlistRowProps = {
  onRemove: (watchlistId: string) => void
  watchlist: WatchlistSummary
}

export function WatchlistRow({ onRemove, watchlist }: WatchlistRowProps) {
  function handleRemove() {
    onRemove(watchlist.id)
  }

  return <Button onClick={handleRemove}>Remove</Button>
}
```

## Encapsulate heavy hook usage

Several native hooks (`useState`, `useEffect`, `useMemo`, `useQuery`, and similar), or a custom hook composed with more hook calls, do not belong in the component body. Move that block into one custom hook under the feature's `hooks/` module. The component reads the result and renders. Document the hook with a full JSDoc block, as required for `hooks/` modules.

```tsx
// ❌ BAD — filter state, the query, and the derived rows all live in the component
export function RecentActivityFeed() {
  const [filter, setFilter] = useState<ActivityFilter>('all')
  const query = useQuery({ queryKey: ['activity'], queryFn: fetchRecentActivity })
  const items = useMemo(
    () => (query.data ?? []).filter((item) => filter === 'all' || item.kind === filter),
    [filter, query.data],
  )

  return <ActivityTimeline items={items} onFilterChange={setFilter} />
}

// ✅ GOOD — the component renders what the hook returns
/**
 * Recent-activity rows for the selected filter.
 *
 * @returns The active filter, a setter, the filtered rows, and the query status
 */
export function useRecentActivityFeed() {
  const [filter, setFilter] = useState<ActivityFilter>('all')
  const query = useQuery({ queryKey: ['activity'], queryFn: fetchRecentActivity })
  const items = query.data == null ? null : filterActivity(query.data, filter)

  return { filter, isError: query.isError, isLoading: query.isLoading, items, setFilter }
}

export function RecentActivityFeed() {
  const { isError, isLoading, items } = useRecentActivityFeed()

  if (isLoading) return <DashboardWidgetSkeleton />
  if (isError) return <DashboardWidgetError message="Couldn't load recent activity." />
  if (items == null || items.length === 0) return <RecentActivityEmpty />

  return <ActivityTimeline items={items} />
}
```

## Check data states in order

When a component renders data that might be missing, check the states in this order: loading, error, empty, then success. Empty means the request finished and returned no record, or returned an empty list. Do not coerce missing data to `[]` before those checks. That turns a load or a failure into an empty state, so the user sees "nothing here" while the request is still running or has failed.

```tsx
// ❌ BAD — `?? []` makes loading and error look like an empty list
export function RecentActivityFeed() {
  const { isError, isLoading, items, refetch } = useRecentActivityFeed()
  const rows = items ?? []

  if (rows.length === 0) {
    return <RecentActivityEmpty />
  }

  if (isLoading) {
    return <DashboardWidgetSkeleton />
  }

  if (isError) {
    return <DashboardWidgetError message="Couldn't load recent activity." onRetry={refetch} />
  }

  return <ActivityTimeline items={rows} />
}

// ✅ GOOD — loading, then error, then empty, then the list
export function RecentActivityFeed() {
  const { isError, isLoading, items, refetch } = useRecentActivityFeed()

  function handleRetry() {
    void refetch()
  }

  if (isLoading) {
    return <DashboardWidgetSkeleton />
  }

  if (isError) {
    return <DashboardWidgetError message="Couldn't load recent activity." onRetry={handleRetry} />
  }

  if (items == null || items.length === 0) {
    return <RecentActivityEmpty />
  }

  return <ActivityTimeline items={items} />
}
```

## Name event handlers

Whenever possible, define a handler above the component's `return`, or inside the custom hook that owns the interaction. Do not write the function inline on a prop. In a list, extract a child component that closes over that row and names the handler there, instead of an arrow in the parent's `map`.

```tsx
// ❌ BAD — the action is an anonymous function inside JSX
export function MarkWatchedButton({ itemId, onMarkWatched }: MarkWatchedButtonProps) {
  return (
    <Button
      onClick={() => {
        onMarkWatched(itemId)
      }}
    >
      Mark watched
    </Button>
  )
}

// ✅ GOOD — the handler is a named function above the return
export function MarkWatchedButton({ itemId, onMarkWatched }: MarkWatchedButtonProps) {
  function handleMarkWatched() {
    onMarkWatched(itemId)
  }

  return <Button onClick={handleMarkWatched}>Mark watched</Button>
}
```

## Prefer shadcn or custom components

User-facing controls and content use a shadcn component from `@/components/ui/*`, or an existing project component such as `ButtonLink` or `PageHeading`. Do not style raw `button`, `a`, `input`, `select`, `textarea`, or dialog markup when a component already covers that control. If none fits, add a custom component in the feature or in `src/components` rather than a one-off native element. A `div`, `span`, or `section` is appropriate only as a layout wrapper that no component represents.

```tsx
// ❌ BAD — native controls skip the shared button and link styles
export function TitleActions({ href }: { href: string }) {
  return (
    <div>
      <a href={href}>View title</a>
      <button type="button">Log watch</button>
    </div>
  )
}

// ✅ GOOD — shared components own the interaction and the styles
export function TitleActions({ href, onLogWatch }: TitleActionsProps) {
  function handleLogWatch() {
    onLogWatch()
  }

  return (
    <div>
      <ButtonLink href={href}>View title</ButtonLink>
      <Button onClick={handleLogWatch}>Log watch</Button>
    </div>
  )
}
```

## Existing code

Refactor opportunistically. When a change touches a component, hook, or JSX block that breaks these rules, bring that code into compliance as part of the change. Do not leave a violation in code you are already editing. Limit the refactor to the module you are changing and the hook or component it needs. Do not start a repository-wide rewrite only to apply this ruleset.
