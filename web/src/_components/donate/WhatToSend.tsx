import {
  RELIEF_ITEMS,
  RELIEF_NOT_ACCEPTED,
} from '@/lib/constants/relief-campaign'
import { Ban, Flame } from 'lucide-react'

export default function WhatToSend() {
  const urgent = RELIEF_ITEMS.filter((item) => item.priority === 'urgent')
  const needed = RELIEF_ITEMS.filter((item) => item.priority === 'needed')

  return (
    <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
      <h2 className="font-heading text-3xl font-bold text-primary sm:text-4xl">
        What to put in the box
      </h2>
      <p className="mt-3 max-w-2xl text-primary/60">
        This is a clothing and shelter drive, not a general collection. Every
        item below is something relief teams on the ground are actively asking
        for.
      </p>

      <div className="mt-8">
        <div className="mb-4 flex items-center gap-2">
          <Flame className="h-4 w-4 text-accent-2" />
          <h3 className="text-sm font-semibold tracking-wider text-primary uppercase">
            Most urgent
          </h3>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {urgent.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-secondary/40 bg-secondary/[0.07] p-5"
            >
              <h4 className="font-heading text-base font-bold text-primary">
                {item.label}
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-primary/60">{item.reason}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-10">
        <h3 className="mb-4 text-sm font-semibold tracking-wider text-primary/60 uppercase">
          Also needed
        </h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {needed.map((item) => (
            <div key={item.id} className="rounded-2xl border border-border bg-surface p-5">
              <h4 className="font-heading text-base font-bold text-primary">
                {item.label}
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-primary/55">{item.reason}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-10 rounded-2xl border border-border bg-surface p-6">
        <div className="mb-3 flex items-center gap-2">
          <Ban className="h-4 w-4 text-primary/40" />
          <h3 className="text-sm font-semibold tracking-wider text-primary/60 uppercase">
            Please do not send
          </h3>
        </div>
        <ul className="grid gap-2 sm:grid-cols-2">
          {RELIEF_NOT_ACCEPTED.map((item) => (
            <li key={item} className="flex gap-2 text-sm text-primary/60">
              <span aria-hidden="true" className="text-primary/25">
                •
              </span>
              {item}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-primary/50">
          A parcel we cannot hand out still costs the drive a courier charge and
          an afternoon of sorting. Send what you would be happy to receive.
        </p>
      </div>
    </section>
  )
}
