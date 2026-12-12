import { segmentMetadata } from '@/lib/seo/segment-layout';

// The theme stylesheet comes from the parent /discover-thriftverse layout.
// Voting closed Nov 16: reachable for old links, out of search.
export const metadata = segmentMetadata({
  noindex: true,
  title: 'Lucky Lakh - Vote the Final Digit',
  description:
    'Lucky Lakh entrants: vote for the last missing digit of the winning code. Voting runs Nov 16, 12:00 PM to 2:00 PM Nepal time, with live results and the winner revealed when it closes.',
  path: '/discover-thriftverse/vote',
});

export default function DigitVoteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
