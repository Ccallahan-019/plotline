import { useOpenState } from '@/providers/OpenStateProvider'

import { useFilterErrors } from '../providers/FilterErrorsProvider'
import { useFilterRegistry } from '../providers/FilterRegistryProvider'
import { useFilters } from '../providers/FiltersProvider'
import { hasValidationErrors, validateFilters } from '../services/validate-filters'

type UseApplyFiltersOptions = {
  onApply?: () => void
}

/**
 * Applies the draft filters when every visible filter passes validation.
 *
 * Hidden filters are skipped, so a content-rating bound left in the draft while its list is
 * unavailable does not block Apply. Closes the filter sheet after a successful apply.
 * Invalid drafts stay open and keep their field errors.
 *
 * @param options.onApply - Called after the draft is committed, before the sheet closes
 * @returns A handler for the Apply button
 */
export function useApplyFilters(options?: UseApplyFiltersOptions) {
  const { setIsOpen } = useOpenState()
  const { applyDraft, draftFilters } = useFilters()
  const { clearErrors, setErrors } = useFilterErrors()
  const { context, visibleDefinitions } = useFilterRegistry()

  const handleApply = () => {
    const errors = validateFilters(draftFilters, visibleDefinitions, context)

    setErrors(errors)

    if (hasValidationErrors(errors)) {
      return
    }

    clearErrors()
    applyDraft()
    options?.onApply?.()
    setIsOpen(false)
  }

  return {
    handleApply,
  }
}
