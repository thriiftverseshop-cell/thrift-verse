'use client';

import { submitBuyerRequest, type SubmitBuyerRequestResult } from '@/actions/buyer-requests';
import {
  BUDGET_PRESETS,
  EMAIL_PATTERN,
  formatNpr,
  MAX_PHOTO_BYTES,
  MAX_PHOTOS,
  normalizeNepaliPhone,
  REQUEST_PHOTO_BUCKET,
  URGENCIES,
  type Urgency,
} from '@/lib/buyer-requests';
import { ClarityEvents, trackClarity } from '@/lib/analytics/clarity';
import { AnalyticsEvents, trackEvent } from '@/lib/analytics/events';
import { createClient } from '@/lib/supabase/client';
import { Check, Copy, ImagePlus, Loader2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface RequestModalProps {
  open: boolean;
  onClose: () => void;
  categories: string[];
  /** What the shopper had typed into search - becomes the starting description. */
  initialQuery?: string;
  initialCategory?: string;
}

const FIELD =
  'bg-fill text-primary placeholder:text-muted focus:ring-primary/20 w-full rounded-2xl px-4 py-3 text-base outline-none focus:ring-2';
const LABEL = 'text-primary mb-1.5 block text-sm font-bold';

type Fields = {
  title: string;
  description: string;
  category: string;
  budgetMin: string;
  budgetMax: string;
  openToOffers: boolean;
  urgency: Urgency | '';
  name: string;
  phone: string;
  email: string;
  city: string;
  consent: boolean;
};

const emptyFields = (title: string, category: string): Fields => ({
  title,
  description: '',
  category,
  budgetMin: '',
  budgetMax: '',
  openToOffers: false,
  urgency: '',
  name: '',
  phone: '',
  email: '',
  city: '',
  consent: false,
});

export default function RequestModal(props: RequestModalProps) {
  // Remount on each open so the form always starts fresh with the current search.
  if (!props.open) return null;
  return <RequestForm {...props} />;
}

function RequestForm({ onClose, categories, initialQuery = '', initialCategory = '' }: RequestModalProps) {
  const [fields, setFields] = useState<Fields>(() =>
    emptyFields(initialQuery.trim().slice(0, 120), initialCategory)
  );
  const [photos, setPhotos] = useState<{ url: string; name: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<SubmitBuyerRequestResult | null>(null);
  const [copied, setCopied] = useState(false);
  const startedAt = useRef(0);
  const honeypot = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const set = <K extends keyof Fields>(key: K, value: Fields[K]) =>
    setFields((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    startedAt.current = Date.now();
    trackEvent(AnalyticsEvents.REQUEST_STARTED, { search_term: initialQuery });
    const closeOnEscape = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', closeOnEscape);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const uploadPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    const room = MAX_PHOTOS - photos.length;
    const picked = Array.from(files).slice(0, room);
    setUploading(true);
    const supabase = createClient();
    const added: { url: string; name: string }[] = [];
    for (const file of picked) {
      if (!file.type.startsWith('image/')) {
        setError('Photos must be images.');
        continue;
      }
      if (file.size > MAX_PHOTO_BYTES) {
        setError(`"${file.name}" is over 5MB.`);
        continue;
      }
      const ext = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
      const path = `${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from(REQUEST_PHOTO_BUCKET)
        .upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) {
        setError('A photo could not be uploaded. You can still send the request without it.');
        continue;
      }
      const { data } = supabase.storage.from(REQUEST_PHOTO_BUCKET).getPublicUrl(path);
      added.push({ url: data.publicUrl, name: file.name });
    }
    setPhotos((current) => [...current, ...added].slice(0, MAX_PHOTOS));
    setUploading(false);
  };

  const validate = (): string | null => {
    if (fields.title.trim().length < 3) return 'Tell us what you are looking for.';
    if (!fields.category) return 'Choose a category.';
    if (fields.description.trim().length < 10) {
      return 'Add a little detail so sellers know what to look for (at least 10 characters).';
    }
    if (!fields.openToOffers) {
      const max = Number(fields.budgetMax);
      if (!fields.budgetMax || !Number.isFinite(max) || max <= 0) {
        return 'Tell us your highest budget, or tick "open to offers".';
      }
      if (fields.budgetMin && Number(fields.budgetMin) > max) {
        return 'Your highest budget must be at least your lowest.';
      }
    }
    if (!fields.urgency) return 'Tell us how soon you need it.';
    if (fields.name.trim().length < 2) return 'Enter your name.';
    if (!normalizeNepaliPhone(fields.phone)) return 'Enter a valid Nepali WhatsApp number (e.g. 98XXXXXXXX).';
    if (fields.email.trim() && !EMAIL_PATTERN.test(fields.email.trim())) {
      return 'That email address does not look right.';
    }
    if (!fields.consent) return 'Please accept the terms and conditions to continue.';
    return null;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = validate();
    if (problem) {
      setError(problem);
      cardRef.current?.querySelector('[data-scroll]')?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setError(null);
    setSubmitting(true);
    const result = await submitBuyerRequest({
      title: fields.title,
      description: fields.description,
      category: fields.category,
      budget_min: fields.openToOffers || !fields.budgetMin ? null : Number(fields.budgetMin),
      budget_max: fields.openToOffers || !fields.budgetMax ? null : Number(fields.budgetMax),
      open_to_offers: fields.openToOffers,
      urgency: fields.urgency as Urgency,
      buyer_name: fields.name,
      whatsapp_phone: fields.phone,
      email: fields.email,
      city: fields.city,
      consent: fields.consent,
      image_urls: photos.map((p) => p.url),
      search_query: initialQuery,
      source: typeof document !== 'undefined' ? document.referrer.slice(0, 200) : undefined,
      website: honeypot.current?.value,
      elapsed_ms: Date.now() - startedAt.current,
    });
    setSubmitting(false);
    if (result.success) {
      trackEvent(AnalyticsEvents.REQUEST_SUBMITTED, { category: fields.category });
      setDone(result);
    } else {
      trackClarity(ClarityEvents.ERROR_SHOWN);
      setError(result.error ?? 'Something went wrong. Please try again.');
    }
  };

  const manageUrl =
    done?.manageToken && typeof window !== 'undefined'
      ? `${window.location.origin}/request/manage/${done.manageToken}`
      : '';

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(manageUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the link is still on screen */
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Post what you're looking for"
      className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center"
    >
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-[#2B211C]/60 backdrop-blur-sm"
      />
      <div
        ref={cardRef}
        className="animate-fade-up border-border/60 bg-surface relative z-10 flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border shadow-2xl sm:rounded-3xl"
      >
        <div className="border-border/50 flex items-start justify-between gap-3 border-b px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-heading text-primary text-xl font-bold tracking-tight">
              {done ? 'Posted' : "Post what you're looking for"}
            </h2>
            {!done && (
              <p className="text-muted mt-0.5 text-sm">
                Tell us what you want. We&apos;ll find a seller and reach out on WhatsApp.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-primary hover:bg-fill flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full"
          >
            <X className="h-5 w-5" strokeWidth={2.2} />
          </button>
        </div>

        {done ? (
          <div className="space-y-5 overflow-y-auto px-5 py-6 sm:px-6">
            <div className="bg-tint-sage rounded-2xl p-4">
              <p className="text-primary text-sm font-bold">Your reference</p>
              <p className="text-primary mt-1 text-2xl font-extrabold tracking-wider">{done.publicCode}</p>
              {done.expiresAt && (
                <p className="text-primary/70 mt-1 text-sm">
                  Stays open until{' '}
                  {new Date(done.expiresAt).toLocaleDateString('en-GB', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                  .
                </p>
              )}
            </div>
            <p className="text-primary text-sm leading-relaxed">
              {done.onBoard
                ? 'Your post is live now, where sellers can see it. '
                : "It's in. It'll go live once we've had a quick look. "}
              We&apos;ll message you on WhatsApp as soon as we find a seller with a match. Keep this link
              to extend or close your post any time.
            </p>
            <div className="bg-fill flex items-center gap-2 rounded-2xl p-2 pl-4">
              <span className="text-muted min-w-0 flex-1 truncate text-sm">{manageUrl}</span>
              <button
                type="button"
                onClick={copyLink}
                className="bg-primary text-surface flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-4 text-sm font-bold"
              >
                {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <a
              href="/requests"
              className="bg-primary text-surface flex h-12 w-full items-center justify-center rounded-full text-sm font-bold"
            >
              {done.onBoard ? 'See it on the board' : 'See what others are looking for'}
            </a>
            <button
              type="button"
              onClick={onClose}
              className="bg-fill text-primary hover:bg-primary/10 h-12 w-full cursor-pointer rounded-full text-sm font-bold"
            >
              Back to shopping
            </button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
            <div data-scroll className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
              {error && (
                <p role="alert" className="bg-deal/10 text-deal rounded-2xl px-4 py-3 text-sm font-semibold">
                  {error}
                </p>
              )}

              {/* Honeypot: invisible to people, tempting to scripts. */}
              <input
                ref={honeypot}
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden
                className="absolute -left-[9999px] h-0 w-0 opacity-0"
              />

              <section className="space-y-4">
                <div>
                  <label htmlFor="rq-title" className={LABEL}>
                    What are you looking for?
                  </label>
                  <input
                    id="rq-title"
                    value={fields.title}
                    onChange={(e) => set('title', e.target.value)}
                    maxLength={120}
                    placeholder="e.g. Black Dr. Martens boots"
                    className={FIELD}
                  />
                </div>
                <div>
                  <label htmlFor="rq-category" className={LABEL}>
                    Category
                  </label>
                  <select
                    id="rq-category"
                    value={fields.category}
                    onChange={(e) => set('category', e.target.value)}
                    className={FIELD}
                  >
                    <option value="">Choose a category</option>
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="rq-description" className={LABEL}>
                    Details
                  </label>
                  <textarea
                    id="rq-description"
                    value={fields.description}
                    onChange={(e) => set('description', e.target.value)}
                    maxLength={500}
                    rows={3}
                    placeholder="Colour, style, condition, anything that helps a seller find it."
                    className={`${FIELD} resize-none`}
                  />
                </div>
              </section>

              <section>
                <span className={LABEL}>Reference photos (optional)</span>
                <div className="flex flex-wrap gap-2">
                  {photos.map((photo) => (
                    <div key={photo.url} className="relative h-20 w-20 overflow-hidden rounded-2xl">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photo.url} alt={photo.name} className="h-full w-full object-cover" />
                      <button
                        type="button"
                        aria-label={`Remove ${photo.name}`}
                        onClick={() => setPhotos((current) => current.filter((p) => p.url !== photo.url))}
                        className="bg-primary/80 text-surface absolute top-1 right-1 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    </div>
                  ))}
                  {photos.length < MAX_PHOTOS && (
                    <label className="bg-fill text-muted hover:bg-primary/10 flex h-20 w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl text-xs font-semibold">
                      {uploading ? (
                        <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
                      ) : (
                        <ImagePlus className="h-5 w-5" aria-hidden />
                      )}
                      {uploading ? 'Uploading' : 'Add'}
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="sr-only"
                        disabled={uploading}
                        onChange={(e) => {
                          void uploadPhotos(e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  )}
                </div>
                <p className="text-muted mt-1.5 text-xs">Up to {MAX_PHOTOS} photos, 5MB each.</p>
              </section>

              <section>
                <span className={LABEL}>Your budget (NPR)</span>
                <div className="mb-3 flex flex-wrap gap-2">
                  {BUDGET_PRESETS.map((preset) => {
                    const on =
                      !fields.openToOffers &&
                      fields.budgetMin === String(preset.min) &&
                      fields.budgetMax === String(preset.max);
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        aria-pressed={on}
                        onClick={() =>
                          setFields((c) => ({
                            ...c,
                            openToOffers: false,
                            budgetMin: String(preset.min),
                            budgetMax: String(preset.max),
                          }))
                        }
                        className={`h-9 cursor-pointer rounded-full px-3.5 text-[13px] font-semibold ${
                          on ? 'bg-primary text-surface' : 'bg-fill text-primary'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    inputMode="numeric"
                    aria-label="Lowest budget"
                    value={fields.budgetMin}
                    disabled={fields.openToOffers}
                    onChange={(e) => set('budgetMin', e.target.value.replace(/\D/g, '').slice(0, 8))}
                    placeholder="From"
                    className={`${FIELD} disabled:opacity-40`}
                  />
                  <input
                    inputMode="numeric"
                    aria-label="Highest budget"
                    value={fields.budgetMax}
                    disabled={fields.openToOffers}
                    onChange={(e) => set('budgetMax', e.target.value.replace(/\D/g, '').slice(0, 8))}
                    placeholder="Up to"
                    className={`${FIELD} disabled:opacity-40`}
                  />
                </div>
                {!fields.openToOffers && fields.budgetMax && Number(fields.budgetMax) > 0 && (
                  <p className="text-muted mt-1.5 text-xs">
                    Up to {formatNpr(Number(fields.budgetMax))}
                  </p>
                )}
                <label className="text-primary mt-3 flex cursor-pointer items-center gap-2.5 text-sm font-semibold">
                  <input
                    type="checkbox"
                    checked={fields.openToOffers}
                    onChange={(e) => set('openToOffers', e.target.checked)}
                    className="accent-primary h-5 w-5"
                  />
                  I&apos;m open to offers
                </label>
              </section>

              <section>
                <span className={LABEL}>How soon do you need it?</span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {URGENCIES.map((u) => {
                    const on = fields.urgency === u.value;
                    return (
                      <button
                        key={u.value}
                        type="button"
                        aria-pressed={on}
                        onClick={() => set('urgency', u.value)}
                        className={`flex cursor-pointer flex-col items-start rounded-2xl px-3.5 py-2.5 text-left ${
                          on ? 'bg-primary text-surface' : 'bg-fill text-primary hover:bg-primary/10'
                        }`}
                      >
                        <span className="text-sm font-bold">{u.label}</span>
                        <span className={`text-xs ${on ? 'text-surface/70' : 'text-muted'}`}>{u.hint}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="space-y-4">
                <span className={LABEL}>How can we reach you?</span>
                <div>
                  <label htmlFor="rq-name" className="sr-only">
                    Your name
                  </label>
                  <input
                    id="rq-name"
                    value={fields.name}
                    onChange={(e) => set('name', e.target.value)}
                    autoComplete="name"
                    maxLength={100}
                    placeholder="Your name"
                    className={FIELD}
                  />
                </div>
                <div>
                  <label htmlFor="rq-phone" className="sr-only">
                    WhatsApp number
                  </label>
                  <input
                    id="rq-phone"
                    type="tel"
                    value={fields.phone}
                    onChange={(e) => set('phone', e.target.value)}
                    autoComplete="tel"
                    placeholder="WhatsApp number (98XXXXXXXX)"
                    className={FIELD}
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="rq-email" className="sr-only">
                      Email (optional)
                    </label>
                    <input
                      id="rq-email"
                      type="email"
                      value={fields.email}
                      onChange={(e) => set('email', e.target.value)}
                      autoComplete="email"
                      placeholder="Email (optional)"
                      className={FIELD}
                    />
                  </div>
                  <div>
                    <label htmlFor="rq-city" className="sr-only">
                      City (optional)
                    </label>
                    <input
                      id="rq-city"
                      value={fields.city}
                      onChange={(e) => set('city', e.target.value)}
                      autoComplete="address-level2"
                      placeholder="City (optional)"
                      className={FIELD}
                    />
                  </div>
                </div>
                <label className="text-primary flex cursor-pointer items-start gap-2.5 text-sm">
                  <input
                    type="checkbox"
                    checked={fields.consent}
                    onChange={(e) => set('consent', e.target.checked)}
                    className="accent-primary mt-0.5 h-5 w-5 shrink-0"
                  />
                  <span>
                    I accept Thriftverse{' '}
                    <a href="/terms" target="_blank" rel="noopener noreferrer" className="font-semibold underline">
                      terms and conditions
                    </a>
                    .
                  </span>
                </label>
              </section>
            </div>

            <div className="border-border/50 border-t px-5 py-4 sm:px-6">
              <button
                type="submit"
                disabled={submitting || uploading}
                className="bg-primary text-surface hover:bg-primary/90 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full text-[15px] font-bold disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                {submitting ? 'Sending…' : 'Send my request'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
