'use client';

import { DT_CAMPAIGN, DT_PLATFORMS } from '@/lib/campaigns/discover-thriftverse';
import {
  ArrowUp,
  Coins,
  Compass,
  Download,
  ExternalLink,
  Gift,
  Heart,
  ScrollText,
  Video,
} from 'lucide-react';
import { DT_DETAILS_ID, DT_FORM_ID, scrollToSection } from './scroll';

const EXPLORE_POINTS = [
  'Browse products across every category',
  'Visit a few thrift stores and their sellers',
  'Try search, the wishlist and ThriftCoin',
];

const RULES = [
  'One entry per WhatsApp number. Open to residents of Nepal.',
  'Nothing is verified automatically - we trust what you tell us, then check it by hand.',
  'All four profile links are required: we check each follow before picking winners.',
  'Option A requires trying the ThriftCoin loading feature. Coins stay in your wallet to spend whenever you like, but are not refundable to eSewa.',
  'Entries whose app username or social handles don’t check out are disqualified at judging.',
  'Votes from anyone who hasn’t entered the campaign are disqualified.',
  'Winners are chosen at Thriftverse’s discretion and announced on the Thriftverse WhatsApp channel.',
];

/**
 * The full campaign story, below the form. Everything a visitor needs to
 * evaluate the campaign lives here, reachable from the "know more" links
 * without ever hiding the form.
 */
export default function CampaignDetails() {
  return (
    <section id={DT_DETAILS_ID} className="relative z-10 scroll-mt-6 px-5 pt-4 pb-20">
      <div className="mx-auto w-full max-w-2xl">
        <div className="dt-rule mb-10" />

        <p className="dt-eyebrow mb-3">About the campaign</p>
        <h2 className="font-heading text-2xl leading-tight font-bold text-white sm:text-3xl">
          What you need to do
        </h2>
        <p className="mt-2.5 text-sm text-white/45">
          Four things. None of them are checked automatically, so please be
          straight with us - mismatched entries are removed at judging.
        </p>

        <ol className="mt-8 space-y-4">
          <li className="dt-card p-6">
            <StepHeading n={1} icon={<Download className="h-4 w-4" />} title="Download & set up" />
            <p className="mt-3 text-sm leading-relaxed text-white/50">
              Install Thriftverse and finish onboarding, so your account exists
              when we go looking for it.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <OutLink href={DT_CAMPAIGN.appStoreUrl} label="App Store" />
              <OutLink href={DT_CAMPAIGN.playStoreUrl} label="Google Play" />
            </div>
          </li>

          <li className="dt-card p-6">
            <StepHeading n={2} icon={<Compass className="h-4 w-4" />} title="Explore Thriftverse" />
            <ul className="mt-3 space-y-2">
              {EXPLORE_POINTS.map((point) => (
                <li key={point} className="flex items-start gap-2.5 text-sm text-white/50">
                  <Dot />
                  {point}
                </li>
              ))}
            </ul>
          </li>

          <li className="dt-card p-6">
            <StepHeading n={3} icon={<Heart className="h-4 w-4" />} title="Follow Thriftverse" />
            <p className="mt-3 text-sm leading-relaxed text-white/50">
              Follow Thriftverse on all four channels, then paste the link to
              your own profile on each in the form. That is how we check the
              follow when judging, so all four are required.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {DT_PLATFORMS.map((platform) => (
                <OutLink key={platform.value} href={platform.url} label={platform.label} />
              ))}
            </div>
          </li>

          <li className="dt-card p-6">
            <StepHeading n={4} icon={<Gift className="h-4 w-4" />} title="Pick one activity" />
            <div className="mt-4 space-y-3">
              <Option
                icon={<Coins className="h-4 w-4" />}
                label="Option A: Try ThriftCoin loading"
                body="Try out the ThriftCoin loading feature and top up through eSewa. There is no minimum, so load whatever amount you want, then tell us the amount and date in the form. You do not have to spend it. Enters the standard draw."
              />
              <Option
                icon={<Video className="h-4 w-4" />}
                label="Option B: Make a reel"
                body="Post a short video about anything Thriftverse - a haul, a store you love, your first order - on any platform, tag us, and paste the link in the form. Competes for the headline prize."
              />
            </div>
          </li>
        </ol>

        {/* What ThriftCoin actually is, for anyone weighing Option A. */}
        <div className="dt-card mt-4 p-6">
          <div className="flex items-center gap-2">
            <Coins className="h-4 w-4 text-[var(--dt-gold)]/70" />
            <p className="dt-eyebrow">About ThriftCoin</p>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-white/50">
            ThriftCoin is Thriftverse&rsquo;s in-app credit. You top it up
            through eSewa and use it to buy products from Thriftverse, the same
            way you would pay with cash at checkout.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-white/50">
            For this campaign you only need to try the loading feature. There is
            no minimum and nothing to spend: your coins sit in your wallet until
            you want them. They have no cash value on their own and cannot be
            withdrawn back to eSewa, so load an amount you are happy to keep.
          </p>
        </div>

        {/* Prize */}
        <div className="dt-card mt-8 p-6 text-center">
          <p className="dt-eyebrow mb-3">What&rsquo;s on the table</p>
          <p className="font-heading dt-gold-text text-3xl font-bold sm:text-4xl">
            {DT_CAMPAIGN.prizeHeadline}
          </p>
          <p className="mt-2 text-sm text-white/45">{DT_CAMPAIGN.prizeSubline}</p>
          <div className="dt-rule my-5" />
          <p className="text-xs text-white/40">
            {DT_CAMPAIGN.entryDeadlineLabel} &middot; {DT_CAMPAIGN.revealLabel}
          </p>
        </div>

        {/* Rules */}
        <div className="dt-card mt-4 p-6">
          <div className="flex items-center gap-2">
            <ScrollText className="h-4 w-4 text-[var(--dt-gold)]/70" />
            <p className="dt-eyebrow">Rules &amp; eligibility</p>
          </div>
          <ul className="mt-4 space-y-2.5">
            {RULES.map((rule) => (
              <li key={rule} className="flex items-start gap-2.5 text-sm leading-relaxed text-white/50">
                <Dot />
                {rule}
              </li>
            ))}
          </ul>
        </div>

        <button
          type="button"
          onClick={() => scrollToSection(DT_FORM_ID)}
          className="dt-btn-gold mt-8 flex w-full cursor-pointer items-center justify-center gap-2 px-6 py-3.5 text-base font-semibold"
        >
          <ArrowUp className="relative z-10 h-4 w-4" />
          <span className="relative z-10">Back to the form</span>
          <span className="dt-sheen" />
        </button>
      </div>
    </section>
  );
}

function Dot() {
  return (
    <span
      className="mt-[0.45rem] h-1 w-1 shrink-0 rounded-full"
      style={{ background: 'var(--dt-gold)' }}
      aria-hidden="true"
    />
  );
}

function StepHeading({ n, icon, title }: { n: number; icon: React.ReactNode; title: string }) {
  return (
    <div className="flex items-center gap-3">
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold"
        style={{
          color: 'var(--dt-gold)',
          background: 'rgba(212,163,115,0.12)',
          border: '1px solid var(--dt-line-strong)',
        }}
      >
        {n}
      </span>
      <h3 className="font-heading flex items-center gap-2 text-lg font-semibold text-white">
        <span className="text-[var(--dt-gold)]/70">{icon}</span>
        {title}
      </h3>
    </div>
  );
}

function Option({ icon, label, body }: { icon: React.ReactNode; label: string; body: string }) {
  return (
    <div className="rounded-xl p-4" style={{ border: '1px solid var(--dt-line)' }}>
      <p className="flex items-center gap-2 text-sm font-semibold text-white">
        <span className="text-[var(--dt-gold)]">{icon}</span>
        {label}
      </p>
      <p className="mt-1.5 text-xs leading-relaxed text-white/45">{body}</p>
    </div>
  );
}

function OutLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="dt-btn-quiet inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium"
    >
      {label}
      <ExternalLink className="h-3 w-3 opacity-50" />
    </a>
  );
}
