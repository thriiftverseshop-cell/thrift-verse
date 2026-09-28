import { segmentMetadata } from '@/lib/seo/segment-layout';
import './theme.css';

// Unlike /founder-circle this page is indexable: people will search the
// campaign by name, and passing `path` is what makes segmentMetadata emit the
// canonical and the OpenGraph block the social bio links need.
export const metadata = segmentMetadata({
  title: 'Lucky Lakh - Discover Thriftverse',
  description:
    'Join Lucky Lakh, the Discover Thriftverse campaign. Entries close Oct 21. Download the app, explore Nepal’s thrift marketplace, follow us, complete one activity and get your participation code.',
  path: '/discover-thriftverse',
});

/**
 * Owns the campaign's scoped stylesheet. A pass-through otherwise - the
 * `'use client'` page below cannot export metadata itself.
 */
export default function DiscoverThriftverseLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
