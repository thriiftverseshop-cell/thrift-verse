import { segmentMetadata } from '@/lib/seo/segment-layout';
import './theme.css';

// Lucky Lakh closed (entries Oct 21, vote Nov 16), so the page is noindex
// from 2026-12-10: it still works for old social links (`path` keeps the
// canonical and OpenGraph block), but stops showing a finished campaign in
// search. Drop `noindex` if a new round reuses this URL.
export const metadata = segmentMetadata({
  noindex: true,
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
