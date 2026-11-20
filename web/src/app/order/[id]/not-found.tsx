import Link from 'next/link'

export default function OrderNotFound() {
  return (
    <div className="bg-background text-primary flex min-h-screen items-center justify-center px-6">
      <div className="max-w-md text-center">
        <h1 className="mb-2 text-3xl font-extrabold tracking-[-0.03em]">Order not found</h1>
        <p className="text-muted mb-6 text-base leading-[1.6]">
          We couldn’t find that order. The link may be wrong or the order may have been removed.
        </p>
        <Link
          href="/track-order"
          className="bg-primary text-surface inline-flex h-12 items-center rounded-full px-6 font-semibold"
        >
          Track an order
        </Link>
      </div>
    </div>
  )
}
