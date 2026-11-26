'use client'

import RequestModal from '@/_components/explore/RequestModal'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'

/**
 * "Post what you're looking for" on the board: opens the form right here instead of taking
 * the visitor to another page. Closing it refreshes the board, so a request
 * they just sent is on it.
 */
export default function RequestButton({
  categories,
  label = 'Post what you\'re looking for',
  className,
}: {
  categories: string[]
  label?: string
  className?: string
}) {
  const router = useRouter()
  // `/requests?post=1` (the mobile menu's shortcut) lands with the form open.
  const arrivedToPost = useSearchParams().get('post') === '1'
  const [open, setOpen] = useState(arrivedToPost)

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {label}
      </button>
      <RequestModal
        open={open}
        categories={categories}
        onClose={() => {
          setOpen(false)
          if (arrivedToPost) router.replace('/requests')
          else router.refresh()
        }}
      />
    </>
  )
}
