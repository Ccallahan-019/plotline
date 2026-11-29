import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

type ContinueWatchingStalledBadgeProps = {
  className?: string
  label: null | string
}

export function ContinueWatchingStalledBadge({
  className,
  label,
}: ContinueWatchingStalledBadgeProps) {
  if (label == null) {
    return null
  }

  return (
    <Badge
      className={cn(
        'border-amber-500/40 bg-background/95 text-amber-700 shadow-sm dark:text-amber-300',
        className,
      )}
      variant="outline"
    >
      {label}
    </Badge>
  )
}
