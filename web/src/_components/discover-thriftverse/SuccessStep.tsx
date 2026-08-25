'use client';

import { DT_CAMPAIGN } from '@/lib/campaigns/discover-thriftverse';
import { copyToClipboard } from '@/utils/clipboard';
import { ArrowRight, Check, Copy, MessageCircle, PartyPopper } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';

interface SuccessStepProps {
  code: string;
}

const NEXT_STEPS = [
  {
    label: 'Screenshot your code',
    sublabel: 'It is shown once, and it is how we identify you if you win.',
  },
  {
    label: 'Join the WhatsApp community',
    sublabel: 'Every campaign update and the winner reveal happens there.',
  },
  {
    label: 'Keep your proof handy',
    sublabel: 'You may be asked for screenshots of your activity at judging.',
  },
  {
    label: 'Follow the 5-day reveal',
    sublabel: DT_CAMPAIGN.revealLabel,
  },
];

/** Placeholder detection, so a forgotten link degrades instead of shipping dead. */
const hasWhatsapp = !DT_CAMPAIGN.whatsappCommunityUrl.includes('REPLACE_ME');

export default function SuccessStep({ code }: SuccessStepProps) {
  const [copied, setCopied] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Move focus to the confirmation rather than leaving it on a button that no
  // longer exists - otherwise screen readers announce nothing on submit.
  useEffect(() => {
    headingRef.current?.focus();
    if (!hasWhatsapp && process.env.NODE_ENV === 'development') {
      console.warn(
        '[discover-thriftverse] whatsappCommunityUrl is still a placeholder - set it in lib/campaigns/discover-thriftverse.ts before launch.'
      );
    }
  }, []);

  const handleCopy = async () => {
    const ok = await copyToClipboard(code);
    if (!ok) {
      toast.error('Could not copy. Please screenshot your code instead.');
      return;
    }
    setCopied(true);
    toast.success('Code copied');
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <section className="relative z-10 px-5 pt-6 pb-20">
      <div className="mx-auto w-full max-w-lg text-center">
        {/* Seal */}
        <div className="relative mx-auto mb-8 flex h-24 w-24 items-center justify-center">
          <span
            className="dt-pulse-ring absolute inset-0 rounded-full"
            style={{ background: 'rgba(212,163,115,0.25)' }}
            aria-hidden="true"
          />
          <span
            className="absolute inset-2 rounded-full"
            style={{
              background: 'linear-gradient(135deg, rgba(212,163,115,0.28), rgba(203,153,126,0.14))',
              border: '1px solid var(--dt-line-strong)',
              boxShadow: 'var(--dt-gold-glow)',
            }}
            aria-hidden="true"
          />
          <PartyPopper className="relative h-8 w-8 text-[var(--dt-gold)]" />
        </div>

        <h2
          ref={headingRef}
          tabIndex={-1}
          className="dt-gold-text font-heading text-3xl leading-tight font-bold outline-none sm:text-4xl"
        >
          You&rsquo;re officially in.
        </h2>
        <p className="mt-3 text-sm text-white/50">
          Your entry is recorded. Here is your participation code.
        </p>

        {/* The code */}
        <div
          className="mt-8 rounded-2xl p-6"
          style={{
            background: 'rgba(212,163,115,0.07)',
            border: '1px dashed var(--dt-line-strong)',
          }}
        >
          <p className="dt-eyebrow mb-3">Discover Thriftverse Code</p>
          <p
            className="font-mono text-3xl font-bold tracking-[0.16em] text-white sm:text-4xl"
            style={{ wordBreak: 'break-all' }}
          >
            {code}
          </p>
          <button
            type="button"
            onClick={handleCopy}
            className="dt-btn-quiet mt-5 inline-flex cursor-pointer items-center gap-2 px-4 py-2 text-xs font-medium"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy code'}
          </button>
        </div>

        {/* WhatsApp - the actual reward, above the fold of what follows */}
        {hasWhatsapp ? (
          <a
            href={DT_CAMPAIGN.whatsappCommunityUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="dt-btn-gold mt-6 flex w-full cursor-pointer items-center justify-center gap-2 px-6 py-3.5 text-base font-semibold"
          >
            <MessageCircle className="relative z-10 h-4 w-4" />
            <span className="relative z-10">Join the WhatsApp community</span>
            <span className="dt-sheen" />
          </a>
        ) : (
          <div
            className="mt-6 rounded-xl px-5 py-4 text-sm text-white/50"
            style={{ border: '1px solid var(--dt-line)' }}
          >
            The WhatsApp community link is coming shortly - watch our
            social accounts for it.
          </div>
        )}

        {/* What happens next */}
        <div className="dt-card mt-8 p-5 text-left">
          <p className="dt-eyebrow mb-4">What happens next</p>
          <ol className="space-y-4">
            {NEXT_STEPS.map((step, i) => (
              <li key={step.label} className="flex items-start gap-3.5">
                <span
                  className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[0.6875rem] font-bold text-[var(--dt-gold)]"
                  style={{
                    background: 'rgba(212,163,115,0.14)',
                    border: '1px solid var(--dt-line-strong)',
                  }}
                >
                  {i + 1}
                </span>
                <div>
                  <p className="text-sm font-medium text-white/75">{step.label}</p>
                  <p className="mt-0.5 text-xs text-white/35">{step.sublabel}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <Link
          href="/"
          className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-[var(--dt-gold)]/60 transition-colors hover:text-[var(--dt-gold)]"
        >
          Start exploring Thriftverse
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}
