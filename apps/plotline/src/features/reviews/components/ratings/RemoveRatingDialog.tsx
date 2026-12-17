'use client'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

type RemoveRatingDialogProps = {
  isRemoving: boolean
  onConfirm: () => void
  onOpenChange: (open: boolean) => void
  open: boolean
  title: string
}

export function RemoveRatingDialog({
  isRemoving,
  onConfirm,
  onOpenChange,
  open,
  title,
}: RemoveRatingDialogProps) {
  function handleConfirm() {
    onConfirm()
  }

  return (
    <AlertDialog onOpenChange={onOpenChange} open={open}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove Rating for {title}</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to remove the rating for {title}? The written review for {title}{' '}
            will be deleted with this rating.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isRemoving}>Cancel</AlertDialogCancel>
          <AlertDialogAction disabled={isRemoving} onClick={handleConfirm} variant="destructive">
            Remove Rating
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
