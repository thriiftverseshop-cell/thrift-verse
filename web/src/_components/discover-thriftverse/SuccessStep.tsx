'use client';

import { DT_CAMPAIGN, type DtEntrySummary } from '@/lib/campaigns/discover-thriftverse';
import { downloadEntryCard } from '@/lib/campaigns/entry-card';
import { copyToClipboard } from '@/utils/clipboard';
import { ChevronRight, Check, Copy, Download, Loader2, MessageCircle, PartyPopper } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import WhatsappChannelModal from './WhatsappChannelModal';

interface SuccessStepProps {
  entry: DtEntrySummary;
}

const NEXT_STEPS = [
  {
    label: 'Save your entry card',
    sublabel: 'Your code is shown once, and it is how we identify you if you win.',
  },
  {
    label: 'Follow the WhatsApp channel',
    sublabel: 'Winner announcements and the next steps are posted there.',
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

export default function SuccessStep({ entry }: SuccessStepProps) {
  const { code } = entry;
  const [copied, setCopied] = useState(false);
  const [channelOpen, setChannelOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Move focus to the confirmation rather than leaving it on a button that no
  // longer exists - otherwise screen readers announce nothing on submit.
  useEffect(() => {
    headingRef.current?.focus();
    // Let the confirmation land first, then ask. The dialog takes focus when
    // it opens and hands it back to the page when closed.
    const timer = setTimeout(() => setChannelOpen(true), 900);
    return () => clearTimeout(timer);
  }, []);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      // Canvas cannot read CSS variables, so hand it the resolved font stacks.
      await downloadEntryCard(entry, {
        heading: headingRef.current
          ? getComputedStyle(headingRef.current).fontFamily
          : 'sans-serif',
        body: getComputedStyle(document.body).fontFamily,
      });
    } catch (err) {
      console.error('Entry card download failed:', err);
      toast.error('Could not download. Please screenshot your code instead.');
    } finally {
      setDownloading(false);
    }
  };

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
          <p className="dt-eyebrow mb-3">{DT_CAMPAIGN.name} Code</p>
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

        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          className="dt-btn-quiet mt-4 flex w-full cursor-pointer items-center justify-center gap-2 px-6 py-3 text-sm font-semibold disabled:cursor-wait disabled:opacity-60"
        >
          {downloading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          {downloading ? 'Preparing your card…' : 'Download entry card'}
        </button>

        {/* Reopens the channel modal for anyone who dismissed it */}
        <button
          type="button"
          onClick={() => setChannelOpen(true)}
          className="dt-btn-gold mt-6 flex w-full cursor-pointer items-center justify-center gap-2 px-6 py-3.5 text-base font-semibold"
        >
          <MessageCircle className="relative z-10 h-4 w-4" />
          <span className="relative z-10">Join our WhatsApp channel</span>
          <span className="dt-sheen" />
        </button>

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
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>

      <WhatsappChannelModal open={channelOpen} onClose={() => setChannelOpen(false)} />
    </section>
  );
}
