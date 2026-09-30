import JsonLd from '@/_components/seo/JsonLd'
import { FAQ_ENTRIES } from '@/lib/constants/faqs'
import { buildFaqSchema } from '@/lib/seo/schemas'
import { segmentMetadata } from '@/lib/seo/segment-layout'

export const metadata = segmentMetadata({
  // Kept under the ~60-char display budget once the layout appends the brand.
  title: 'Thrift Shopping in Nepal: FAQs',
  description:
    'Answers to common questions about buying and selling preloved clothes on Thriftverse in Nepal: eSewa and cash on delivery payment, NCM delivery times, category return windows, and opening a free store.',
  path: '/faqs',
})

// The schema and the visible accordion read the same constant, so they cannot
// disagree - structured data that does not match the page invalidates the
// rich result.
export default function FaqsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <>
      <JsonLd data={buildFaqSchema(FAQ_ENTRIES)} />
      {children}
    </>
  )
}
