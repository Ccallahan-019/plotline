/**
 * Writes `where[field][in][index]` params in the shape Payload's REST API expects.
 *
 * @param searchParams - Params object to add to. Modified in place
 * @param field - Field path to filter on
 * @param values - Values the field may match
 */
export function appendInFilter(
  searchParams: Record<string, number | string>,
  field: string,
  values: readonly (number | string)[],
) {
  values.forEach((value, index) => {
    searchParams[`where[${field}][in][${index}]`] = value
  })
}

/**
 * Writes inclusive bounds for one Payload field.
 *
 * `min` becomes `greater_than_equal` and `max` becomes `less_than_equal`. A missing
 * side is omitted. `0` is a real bound. Payload ANDs both operators when both are set.
 *
 * @param searchParams - Params object to add to. Modified in place
 * @param field - Field path to filter on
 * @param bounds.max - Inclusive upper bound
 * @param bounds.min - Inclusive lower bound
 */
export function appendRangeFilter(
  searchParams: Record<string, number | string>,
  field: string,
  bounds: { max?: null | number | string; min?: null | number | string },
) {
  const { max, min } = bounds

  if (min != null) {
    searchParams[`where[${field}][greater_than_equal]`] = min
  }

  if (max != null) {
    searchParams[`where[${field}][less_than_equal]`] = max
  }
}
