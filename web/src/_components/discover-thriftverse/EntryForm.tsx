'use client';

import { submitDiscoverEntry } from '@/actions/discover-thriftverse';
import { DT_PLATFORMS, type DtActivity } from '@/lib/campaigns/discover-thriftverse';
import {
  discoverThriftverseSchema,
  type DiscoverThriftverseFormData,
} from '@/lib/validations/discover-thriftverse';
import { yupResolver } from '@hookform/resolvers/yup';
import { AtSign, Coins, ExternalLink, HelpCircle, Mail, MapPin, Phone, Send, User, Video } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import ActivityChoice from './ActivityChoice';
import DtField from './DtField';
import PlatformIcon from './PlatformIcon';
import { DT_DETAILS_ID, DT_FORM_ID, scrollToSection } from './scroll';

interface EntryFormProps {
  onSuccess: (code: string) => void;
}

export default function EntryForm({ onSuccess }: EntryFormProps) {
  const mountedAtRef = useRef<number | null>(null);
  const elapsedRef = useRef<number | undefined>(undefined);
  const sourceRef = useRef<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    resetField,
    clearErrors,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<DiscoverThriftverseFormData>({
    resolver: yupResolver(discoverThriftverseSchema),
    defaultValues: {
      full_name: '',
      email: '',
      whatsapp_phone: '',
      city: null,
      thriftverse_username: '',
      youtube_url: '',
      instagram_url: '',
      facebook_url: '',
      tiktok_url: '',
      // Left undefined so the "choose one" error fires instead of silently
      // defaulting someone into a track they never picked.
      activity: undefined as unknown as DtActivity,
      reel_url: null,
      tripcoins_reference: null,
      confirmed_downloaded: false,
      confirmed_explored: false,
      confirmed_followed: false,
      website: '',
    },
  });

  const activity = watch('activity') as DtActivity | undefined;

  // Timing is captured in an effect, not at render: render can run more than
  // once, and Date.now() during render is impure.
  useEffect(() => {
    mountedAtRef.current = Date.now();
  }, []);

  // Which bio link sent them here. Read once on the client - ?src= wins, the
  // referrer host is the fallback.
  useEffect(() => {
    const src = new URLSearchParams(window.location.search).get('src');
    if (src) {
      sourceRef.current = src.slice(0, 200);
      return;
    }
    if (document.referrer) {
      try {
        sourceRef.current = new URL(document.referrer).host;
      } catch {
        // Malformed referrer - attribution is nice to have, not worth throwing over.
      }
    }
  }, []);

  // Switching tracks must not leave the previous track's answer behind, or a
  // typed-then-abandoned reel link rides along with a ThriftCoin entry.
  useEffect(() => {
    if (activity === 'reel') {
      resetField('tripcoins_reference', { defaultValue: null });
      clearErrors('tripcoins_reference');
    } else if (activity === 'tripcoins') {
      resetField('reel_url', { defaultValue: null });
      clearErrors('reel_url');
    }
  }, [activity, resetField, clearErrors]);

  const onSubmit = async (data: DiscoverThriftverseFormData) => {
    const result = await submitDiscoverEntry({
      full_name: data.full_name,
      email: data.email,
      whatsapp_phone: data.whatsapp_phone,
      city: data.city ?? null,
      thriftverse_username: data.thriftverse_username,
      youtube_url: data.youtube_url,
      instagram_url: data.instagram_url,
      facebook_url: data.facebook_url,
      tiktok_url: data.tiktok_url,
      activity: data.activity as DtActivity,
      reel_url: data.reel_url ?? null,
      tripcoins_reference: data.tripcoins_reference ?? null,
      source: sourceRef.current,
      // Abuse signals. Both are advisory - the server records them alongside
      // the entry rather than rejecting, so a false positive never costs a
      // real person their entry.
      website: data.website,
      elapsed_ms: elapsedRef.current,
    });

    if (result.success && result.code) {
      reset();
      onSuccess(result.code);
    } else {
      toast.error(result.error || 'Something went wrong. Please try again.');
    }
  };

  /**
   * Stamps how long the form was on screen, then hands off to react-hook-form.
   * Wrapping rather than passing `handleSubmit(onSubmit)` straight to the form
   * keeps the submit pipeline out of render.
   */
  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const mountedAt = mountedAtRef.current;
    elapsedRef.current = mountedAt === null ? undefined : Date.now() - mountedAt;
    return handleSubmit(onSubmit)(event);
  };

  return (
    <section id={DT_FORM_ID} className="relative z-10 scroll-mt-6 px-5 pb-10">
      <div className="mx-auto w-full max-w-lg">
        <div className="dt-card dt-rise relative overflow-hidden p-6 sm:p-8">
          <div
            className="pointer-events-none absolute -top-24 left-1/2 h-40 w-64 -translate-x-1/2 rounded-full blur-3xl"
            style={{ background: 'rgba(212,163,115,0.12)' }}
            aria-hidden="true"
          />

          <div className="relative mb-7">
            <h2 className="font-heading text-2xl font-bold text-white sm:text-3xl">
              Enter the campaign
            </h2>
            <p className="mt-1.5 text-sm text-white/40">
              Your participation code appears the moment you submit.
            </p>
            <button
              type="button"
              onClick={() => scrollToSection(DT_DETAILS_ID)}
              className="mt-3 inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[var(--dt-gold)]/75 underline-offset-2 transition-colors hover:text-[var(--dt-gold)] hover:underline"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              New here? Read what the campaign asks for
            </button>
          </div>

          <form onSubmit={handleFormSubmit} className="relative space-y-5" noValidate>
            {/* Honeypot - off-screen rather than display:none, which some bots skip. */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
              <label htmlFor="dt-website">Website</label>
              <input
                id="dt-website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                {...register('website')}
              />
            </div>

            <DtField
              label="Full name"
              required
              icon={<User className="h-4 w-4" />}
              placeholder="Your full name"
              autoComplete="name"
              error={errors.full_name?.message}
              {...register('full_name')}
            />

            <DtField
              label="WhatsApp number"
              required
              type="tel"
              inputMode="tel"
              icon={<Phone className="h-4 w-4" />}
              placeholder="98XXXXXXXX"
              autoComplete="tel"
              hint="We announce and contact winners here - a wrong number means no prize."
              error={errors.whatsapp_phone?.message}
              {...register('whatsapp_phone')}
            />

            <DtField
              label="Email address"
              required
              type="email"
              icon={<Mail className="h-4 w-4" />}
              placeholder="you@example.com"
              autoComplete="email"
              error={errors.email?.message}
              {...register('email')}
            />

            <DtField
              label="City"
              icon={<MapPin className="h-4 w-4" />}
              placeholder="Kathmandu"
              autoComplete="address-level2"
              error={errors.city?.message}
              {...register('city')}
            />

            <Divider label="Your accounts" />

            <DtField
              label="Thriftverse app username"
              required
              icon={<AtSign className="h-4 w-4" />}
              placeholder="yourusername"
              autoComplete="off"
              hint="Exactly as it appears in the app - this is how we match your entry."
              error={errors.thriftverse_username?.message}
              {...register('thriftverse_username')}
            />

            <Divider label="Where you followed us" />

            <p className="-mt-1 text-xs leading-relaxed text-white/35">
              Paste the link to your profile on each channel, so we can check
              the follow when judging. Open your profile, tap share, and copy
              the link.
            </p>

            {DT_PLATFORMS.map((platform) => (
              <DtField
                key={platform.value}
                label={`${platform.label} profile link`}
                required
                type="url"
                inputMode="url"
                icon={<PlatformIcon platform={platform.value} />}
                placeholder={platform.placeholder}
                autoComplete="off"
                spellCheck={false}
                error={errors[platform.field]?.message}
                {...register(platform.field)}
              />
            ))}

            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-white/30">
              <span>Not following yet?</span>
              {DT_PLATFORMS.map((platform) => (
                <a
                  key={platform.value}
                  href={platform.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[var(--dt-gold)]/70 underline-offset-2 transition-colors hover:text-[var(--dt-gold)] hover:underline"
                >
                  {platform.label}
                  <ExternalLink className="h-3 w-3 opacity-60" />
                </a>
              ))}
            </div>

            <Divider label="Your activity" />

            <ActivityChoice
              registration={register('activity')}
              selected={activity ?? null}
              error={errors.activity?.message}
            />

            {activity === 'reel' && (
              <DtField
                label="Link to your posted video"
                required
                type="url"
                icon={<Video className="h-4 w-4" />}
                placeholder="https://www.instagram.com/reel/..."
                autoComplete="off"
                hint="Make sure the post is public and tags Thriftverse."
                error={errors.reel_url?.message}
                {...register('reel_url')}
              />
            )}

            {activity === 'tripcoins' && (
              <DtField
                label="How much ThriftCoin did you load, and when?"
                required
                icon={<Coins className="h-4 w-4" />}
                placeholder="e.g. Rs. 500 on 12 Aug"
                autoComplete="off"
                hint="Your eSewa reference works too. Any amount counts - there is no minimum, and you do not have to spend it."
                error={errors.tripcoins_reference?.message}
                {...register('tripcoins_reference')}
              />
            )}

            <Divider label="Confirm" />

            <div className="space-y-3">
              <Attestation
                label="I've downloaded Thriftverse and finished onboarding"
                error={errors.confirmed_downloaded?.message}
                {...register('confirmed_downloaded')}
              />
              <Attestation
                label="I've explored products, stores and sellers in the app"
                error={errors.confirmed_explored?.message}
                {...register('confirmed_explored')}
              />
              <Attestation
                label="I've followed Thriftverse on all four channels"
                error={errors.confirmed_followed?.message}
                {...register('confirmed_followed')}
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="dt-btn-gold mt-2 flex w-full cursor-pointer items-center justify-center gap-2 px-6 py-3.5 text-base font-semibold"
            >
              <span className="relative z-10">
                {isSubmitting ? 'Submitting…' : 'Submit & get my code'}
              </span>
              {!isSubmitting && <Send className="relative z-10 h-4 w-4" />}
              <span className="dt-sheen" />
            </button>

            <p className="text-center text-xs leading-relaxed text-white/25">
              One entry per WhatsApp number. Open to residents of Nepal. Entries
              with details that don&rsquo;t match your app or social accounts are
              disqualified.{' '}
              <button
                type="button"
                onClick={() => scrollToSection(DT_DETAILS_ID)}
                className="cursor-pointer text-white/40 underline underline-offset-2 hover:text-[var(--dt-gold)]"
              >
                Full rules
              </button>
            </p>
          </form>
        </div>
      </div>
    </section>
  );
}

function Divider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 pt-2 pb-1">
      <div className="dt-rule flex-1" />
      <span className="text-xs whitespace-nowrap text-white/25">{label}</span>
      <div className="dt-rule flex-1" />
    </div>
  );
}

const Attestation = function Attestation({
  label,
  error,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) {
  return (
    <div>
      <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-white/60">
        <input type="checkbox" className="dt-check mt-0.5" {...props} />
        {label}
      </label>
      {error && <p className="mt-1 ml-8 text-xs text-red-400">{error}</p>}
    </div>
  );
};
