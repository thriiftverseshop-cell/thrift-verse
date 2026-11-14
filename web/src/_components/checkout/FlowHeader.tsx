import Image from 'next/image';
import Link from 'next/link';

/** The pared-down header for steps where the shopper shouldn't wander off. */
export default function FlowHeader({
  children,
  action,
}: {
  children?: React.ReactNode;
  action: { href: string; label: string };
}) {
  return (
    <header className="border-border border-b">
      <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-3 px-6 py-4">
        <Link href="/" aria-label="Thriftverse home" className="shrink-0 rounded-full">
          <Image
            src="/images/horizontal-logo.png"
            alt=""
            width={159}
            height={44}
            priority
            className="h-11 w-auto"
          />
        </Link>
        {children}
        <Link
          href={action.href}
          className="bg-fill hover:bg-primary/10 flex h-11 items-center rounded-full px-[18px] text-sm font-semibold transition-colors"
        >
          {action.label}
        </Link>
      </div>
    </header>
  );
}
