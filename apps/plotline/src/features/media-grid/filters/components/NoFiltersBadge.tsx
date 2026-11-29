import { Badge } from '@/components/ui/badge'

export function NoFiltersBadge() {
  return (
    <Badge className="h-6.5 rounded-full text-xs" variant="secondary">
      <span className="text-muted-foreground">No filters applied</span>
    </Badge>
  )
}
