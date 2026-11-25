'use client'

import RequestModal from '@/_components/explore/RequestModal'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

/**
 * "Request an item" on the board: opens the form right here instead of taking
 * the visitor to another page. Closing it refreshes the board, so a request
 * they just sent is on it.
 */
export default function RequestButton({
  categories,
  label = 'Request an item',
  className,
}: {
  categories: string[]
  label?: string
  className?: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)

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
          router.refresh()
        }}
      />
    </>
  )
}
