import { AspectRatio } from '@/components/ui/aspect-ratio'
import { Item, ItemContent, ItemHeader } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'

type MediaGridItemLoadingProps = {
  ratio: number
}

export function MediaGridItemLoading({ ratio }: MediaGridItemLoadingProps) {
  return (
    <Item className="items-start overflow-hidden p-0" size="xs">
      <ItemHeader>
        <AspectRatio className="relative w-full rounded-md bg-muted" ratio={ratio} />
      </ItemHeader>
      <ItemContent>
        <Skeleton className="h-4 w-full" />
        <Skeleton className="mt-1 h-3 w-1/2" />
      </ItemContent>
    </Item>
  )
}
