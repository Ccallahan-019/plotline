import type {
  FilterDefinition,
  FilterRenderContext,
  FilterValidationErrors,
  MediaFilters,
} from '../types'

// True when any field returned an error message.
export function hasValidationErrors(errors: FilterValidationErrors): boolean {
  return Object.values(errors).some((message) => message !== null)
}

/**
 * Collects field errors from every filter definition that validates.
 *
 * @param filters - Draft filters to check
 * @param definitions - Filters to check. Callers pass the visible ones so a hidden filter cannot block Apply
 * @param context - Lists the validators need, such as content ratings and their order
 * @returns Error messages keyed by filter, omitting fields that passed
 */
export function validateFilters(
  filters: MediaFilters,
  definitions: FilterDefinition[],
  context: FilterRenderContext = {},
): FilterValidationErrors {
  const errors: FilterValidationErrors = {}

  for (const definition of definitions) {
    if (!definition.validate) {
      continue
    }

    const fieldErrors = definition.validate(filters, context)

    for (const [key, message] of Object.entries(fieldErrors)) {
      if (message) {
        errors[key] = message
      }
    }
  }

  return errors
}
