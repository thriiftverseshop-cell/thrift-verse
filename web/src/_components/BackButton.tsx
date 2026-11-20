'use client'

import { ChevronLeft } from 'lucide-react'
import { useRouter } from 'next/navigation'

interface BackButtonProps {
  label?: string
  className?: string
}

/**
 * Round back button. A real history step, so the marketplace comes back with
 * its filters - it keeps them in the URL. Opened from a shared link there is
 * nothing to go back to, so it goes to the marketplace instead.
 */
const BackButton = ({ label = 'Back', className = '' }: BackButtonProps) => {
  const router = useRouter()

  return (
    <button
      type="button"
      aria-label={label}
      onClick={() => (window.history.length > 1 ? router.back() : router.push('/'))}
      className={`text-primary flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors md:h-12 md:w-12 ${className}`}
    >
      <ChevronLeft className="h-[22px] w-[22px]" strokeWidth={2.2} />
    </button>
  )
}

export default BackButton
