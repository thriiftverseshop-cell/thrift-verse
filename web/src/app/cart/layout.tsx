import { segmentMetadata } from '@/lib/seo/segment-layout'

export { default } from '@/lib/seo/segment-layout'

export const metadata = segmentMetadata({
  title: 'Your Cart',
  description:
    'Items you have added to your Thriftverse cart.',
  noindex: true,
})
