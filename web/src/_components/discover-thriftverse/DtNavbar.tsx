import { DT_CAMPAIGN } from '@/lib/campaigns/discover-thriftverse';
import Image from 'next/image';
import Link from 'next/link';

/**
 * Campaign header. The site Header is cream and carries marketplace nav, both
 * of which break the page - so this is a deliberately minimal stand-in.
 */
export default function DtNavbar() {
  return (
    <header className="relative z-20 flex h-16 items-center justify-between px-5 sm:px-8">
      <Link href="/" className="flex items-center" aria-label="Thriftverse home">
        {/* Rendered unfiltered on purpose. The art is already warm cream and
            clay on transparent, which sits naturally on the campaign's near
            black. An earlier `brightness-0 invert` flattened the mark's three
            tones into one solid white blob. */}
        <Image
          src="/images/horizontal-logo.png"
          alt="Thriftverse"
          width={1168}
          height={324}
          className="h-7 w-auto sm:h-8"
          priority
        />
      </Link>

      <span
        className="rounded-full px-3 py-1 text-[0.625rem] font-semibold tracking-[0.18em] whitespace-nowrap uppercase sm:text-[0.6875rem]"
        style={{
          color: 'var(--dt-gold)',
          border: '1px solid var(--dt-line-strong)',
          background: 'rgba(212,163,115,0.08)',
        }}
      >
        {DT_CAMPAIGN.name} &rsquo;26
      </span>
    </header>
  );
}
