'use client';

import * as Sentry from '@sentry/nextjs';
import { BookX } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useTransition } from 'react';

/**
 * The journal (or one guide) couldn't be read from the database. "Try again"
 * re-runs the server render — reset() alone would only re-render what failed
 * on the client — and the error is never cached, so a retry really retries.
 * Covers /blogs and /blogs/[slug].
 */
export default function BlogsError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  const [retrying, startTransition] = useTransition();

  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });

  return (
    <div className="bg-background flex min-h-screen flex-col items-center justify-center px-4">
      <div className="flex max-w-md flex-col items-center text-center">
        <div className="bg-tint-peach mb-6 flex h-20 w-20 items-center justify-center rounded-[22px]">
          <BookX className="text-primary h-10 w-10" strokeWidth={1.5} />
        </div>

        <h1 className="text-primary mb-2 text-[28px] leading-[1.1] font-extrabold tracking-[-0.035em]">
          Couldn&apos;t load the journal
        </h1>
        <p className="text-muted mb-7 text-base leading-[1.6]">
          Something went wrong on our side. Try again in a moment, or keep browsing the shop.
        </p>

        <div className="flex flex-wrap justify-center gap-2.5">
          <button
            onClick={retry}
            disabled={retrying}
            className="bg-primary text-surface inline-flex h-[50px] cursor-pointer items-center rounded-full px-6 font-bold disabled:opacity-60"
          >
            {retrying ? 'Trying again…' : 'Try again'}
          </button>
          <Link href="/shop" className="bg-fill text-primary inline-flex h-[50px] items-center rounded-full px-6 font-bold">
            Back to shop
          </Link>
        </div>
      </div>
    </div>
  );
}
