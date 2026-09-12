import {
  RELIEF_DESTINATION_ADDRESS,
  RELIEF_DESTINATION_LABEL,
} from '@/lib/constants/relief-campaign'
import { Boxes, MapPin, PackageOpen, Truck } from 'lucide-react'

const steps = [
  {
    icon: PackageOpen,
    title: 'You pack a box',
    body: 'Clean, dry, sealed. Blankets, raincoats, warm clothes: whatever you can spare from the list above.',
  },
  {
    icon: MapPin,
    title: 'You book a pickup here',
    body: 'The form below books a real Nepal Can Move shipment to our Kathmandu hub and gives you an NCM order ID.',
  },
  {
    icon: Truck,
    title: 'NCM moves it, we pay',
    body: 'Drop it at your nearest branch or let a rider collect it. Nothing is collected from you at the counter.',
  },
  {
    icon: Boxes,
    title: 'We sort and drive it up',
    body: `Every parcel lands at ${RELIEF_DESTINATION_LABEL}. Our team sorts by category and size, then loads the convoy for Rasuwa.`,
  },
]

export default function HowItWorks() {
  return (
    <section className="bg-surface py-16 sm:py-20">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <h2 className="font-heading text-3xl font-bold text-primary sm:text-4xl">
          How your box gets to Rasuwa
        </h2>
        <p className="mt-3 max-w-2xl text-primary/60">
          You do not need to be in Kathmandu. Nepal Can Move has branches across
          the country, and every one of them can reach us.
        </p>

        <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => {
            const Icon = step.icon
            return (
              <li key={step.title} className="relative">
                <div className="mb-4 flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-surface">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="font-heading text-sm font-bold text-secondary">
                    0{index + 1}
                  </span>
                </div>
                <h3 className="font-heading text-lg font-bold text-primary">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-primary/60">{step.body}</p>
              </li>
            )
          })}
        </ol>

        <div className="mt-10 flex items-start gap-3 rounded-2xl border border-border bg-background p-5">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
          <p className="text-sm leading-relaxed text-primary/65">
            <span className="font-semibold text-primary">
              Every parcel in this drive goes to one address:
            </span>{' '}
            {RELIEF_DESTINATION_ADDRESS}. One destination means one sorting floor,
            one manifest and one convoy, which is the only way a drive this size
            stays accountable.
          </p>
        </div>
      </div>
    </section>
  )
}
