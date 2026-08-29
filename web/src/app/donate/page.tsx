import Footer from '@/_components/landing/Footer'
import {
  HowItWorks,
  ReliefHero,
  ReliefNavbar,
  ReliefProgress,
  ReliefSources,
  WhatToSend,
} from '@/_components/donate'
import SendParcelSection from '@/app/donate/SendParcelSection'
import {
  getReliefDonationStats,
  getReliefPickupBranches,
} from '@/actions/relief-donation'
import { RELIEF_DESTINATION_ADDRESS } from '@/lib/constants/relief-campaign'
import { absoluteUrl, SITE_NAME } from '@/lib/seo/site'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Rasuwa Flood Relief: Send Blankets, Raincoats & Warm Clothes',
  description:
    'Send blankets, raincoats and warm clothes to families displaced by the 26 August 2026 Rasuwa flood. Book a free NCM pickup from any branch in Nepal. Thriftverse pays the courier, collects in Kathmandu and delivers to the affected wards.',
  alternates: { canonical: absoluteUrl('/donate') },
  openGraph: {
    title: `Rasuwa Flood Relief Drive | ${SITE_NAME}`,
    description:
      'The water took the houses. The cold is what comes next. Send warm clothes and blankets to Rasuwa. Free NCM pickup from any branch in Nepal.',
    url: absoluteUrl('/donate'),
    siteName: SITE_NAME,
  },
}

// The branch list is cached for an hour inside the NCM client, but the pledge
// counter should not go stale for long.
export const revalidate = 300

export default async function DonatePage() {
  const [branches, stats] = await Promise.all([
    getReliefPickupBranches(),
    getReliefDonationStats(),
  ])

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'DonateAction',
    name: 'Rasuwa Flood Relief Drive',
    description:
      'In-kind donation drive collecting blankets, raincoats and warm clothes for families displaced by the 26 August 2026 Rasuwa flood in Nepal.',
    url: absoluteUrl('/donate'),
    recipient: {
      '@type': 'Organization',
      name: SITE_NAME,
      url: absoluteUrl('/'),
      address: {
        '@type': 'PostalAddress',
        streetAddress: RELIEF_DESTINATION_ADDRESS,
        addressLocality: 'Kathmandu',
        addressCountry: 'NP',
      },
    },
  }

  return (
    <div className="min-h-screen bg-background">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <ReliefNavbar />
      <main>
        <ReliefHero />
        <ReliefProgress
          parcelCount={stats.parcelCount}
          totalWeightKg={stats.totalWeightKg}
        />
        <WhatToSend />
        <HowItWorks />
        <SendParcelSection branches={branches} />
        <ReliefSources />
      </main>
      <Footer />
    </div>
  )
}
