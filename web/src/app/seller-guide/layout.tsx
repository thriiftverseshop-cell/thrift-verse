import { segmentMetadata } from '@/lib/seo/segment-layout'

export { default } from '@/lib/seo/segment-layout'

export const metadata = segmentMetadata({
  // Kept under the ~60-char display budget once the layout appends the brand.
  title: 'How to Run a Thrift Store in Nepal',
  description:
    'A practical guide to listing, pricing, packing and shipping preloved items on Thriftverse, from photographs to the NCM drop-off.',
  path: '/seller-guide',
})
