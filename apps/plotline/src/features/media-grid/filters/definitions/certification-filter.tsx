import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
} from '@/components/ui/select'
import { ShowIf } from '@/components/utils/ShowIf'
import {
  CERTIFICATION_SELECT_ANY,
  certificationBadgeLabel,
  certificationBoundSelectChoice,
  certificationFilterError,
} from '@/features/search/services/certification-filter'

import type {
  FilterDefinition,
  FilterFieldRenderProps,
  FilterRenderContext,
  FilterValidationErrors,
  MediaFilters,
} from '../types'

export const CONTENT_RATING_FILTER_KEY = 'content-rating'

type CertificationBoundSelectProps = {
  certifications: readonly { certification: string }[]
  label: string
  onChange: (certification: string | undefined) => void
  value: string | undefined
}

function CertificationBoundSelect({
  certifications,
  label,
  onChange,
  value,
}: CertificationBoundSelectProps) {
  const choice = certificationBoundSelectChoice(value)
  const isListed =
    value !== undefined && certifications.some((item) => item.certification === value)

  function handleChange(next: null | string) {
    if (next === null || next === CERTIFICATION_SELECT_ANY) {
      onChange(undefined)
      return
    }

    onChange(next)
  }

  return (
    <Select onValueChange={handleChange} value={choice.value}>
      <SelectTrigger aria-label={label} className="w-full">
        {choice.label}
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        <SelectGroup>
          <SelectItem value={CERTIFICATION_SELECT_ANY}>Any</SelectItem>
          {value !== undefined && !isListed ? <SelectItem value={value}>{value}</SelectItem> : null}
          {certifications.map((item) => (
            <SelectItem key={item.certification} value={item.certification}>
              {item.certification}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

function ContentRatingFilterField({
  context,
  draftFilters,
  errors,
  setDraftFilters,
}: FilterFieldRenderProps) {
  const certifications = context.certifications ?? []
  const regionLabel = context.certificationRegion ? ` (${context.certificationRegion})` : ''
  const error = errors[CONTENT_RATING_FILTER_KEY]

  if (certifications.length === 0) {
    return null
  }

  function handleMaxChange(certificationMax: string | undefined) {
    setDraftFilters({
      ...draftFilters,
      certificationMax,
    })
  }

  function handleMinChange(certificationMin: string | undefined) {
    setDraftFilters({
      ...draftFilters,
      certificationMin,
    })
  }

  return (
    <Field>
      <FieldLabel className="mb-2 font-semibold">{`Content rating${regionLabel}`}</FieldLabel>
      <FieldGroup className="grid grid-cols-2 gap-3">
        <Field>
          <FieldLabel className="text-muted-foreground">Minimum</FieldLabel>
          <CertificationBoundSelect
            certifications={certifications}
            label="Minimum content rating"
            onChange={handleMinChange}
            value={draftFilters.certificationMin}
          />
        </Field>
        <Field>
          <FieldLabel className="text-muted-foreground">Maximum</FieldLabel>
          <CertificationBoundSelect
            certifications={certifications}
            label="Maximum content rating"
            onChange={handleMaxChange}
            value={draftFilters.certificationMax}
          />
        </Field>
      </FieldGroup>
      <ShowIf condition={!!error}>
        <FieldDescription className="text-destructive">{error}</FieldDescription>
      </ShowIf>
    </Field>
  )
}

function validateContentRating(
  filters: MediaFilters,
  context: FilterRenderContext,
): FilterValidationErrors {
  const { certificationMax, certificationMin } = filters
  const message = certificationFilterError(
    { certificationMax, certificationMin },
    context.certifications ?? [],
  )

  if (!message) {
    return {}
  }

  return {
    [CONTENT_RATING_FILTER_KEY]: message,
  }
}

export const certificationFilterDefinition: FilterDefinition = {
  group: 'tmdb',
  isEnabled: (context) => (context.certifications?.length ?? 0) > 0,
  key: CONTENT_RATING_FILTER_KEY,
  label: 'Content rating',
  remove: (filters) => {
    const next = { ...filters }
    delete next.certificationMax
    delete next.certificationMin
    return next
  },
  render: (props) => <ContentRatingFilterField {...props} />,
  toBadge: (filters) => {
    const { certificationMax, certificationMin } = filters
    const label = certificationBadgeLabel({ certificationMax, certificationMin })

    if (!label) {
      return null
    }

    return {
      key: CONTENT_RATING_FILTER_KEY,
      prefix: 'Content rating',
      values: [label],
    }
  },
  validate: validateContentRating,
}
