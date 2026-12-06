'use client';

import { getProductReels, type HomeReel } from '@/actions/reels';
import { ClarityEvents, trackClarity } from '@/lib/analytics/clarity';
import { loadCached, peekCached } from '@/lib/session-cache';
import BackButton from '@/_components/BackButton';
import { Maximize2, Share } from 'lucide-react';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import Lightbox, { type Slide } from 'yet-another-react-lightbox';
import Video from 'yet-another-react-lightbox/plugins/video';
import Zoom from 'yet-another-react-lightbox/plugins/zoom';
import 'yet-another-react-lightbox/styles.css';
import { shareProduct } from './share';

interface ProductGalleryProps {
  images: string[];
  title: string;
  productId: string;
  shareUrl: string;
  /** Tailwind background class shown behind photos while they load. */
  tint: string;
}

// `key` stays the same when the video is slotted in after the page loads, so
// the photos after it are not remounted.
type Media =
  | { kind: 'image'; key: string; src: string }
  | { kind: 'video'; key: string; reel: HomeReel };

const PHOTO_BUTTON =
  'bg-surface text-primary flex h-11 w-11 cursor-pointer items-center justify-center rounded-full';

function formatDuration(ms: number) {
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function PlayIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="fill-current">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

/**
 * Product photos and, when a live reel tags the product, its video - one set
 * of media in the main frame, the thumbnails, the phone strip and the zoom
 * lightbox alike. The video sits second, after the cover photo.
 */
export default function ProductGallery({
  images,
  title,
  productId,
  shareUrl,
  tint,
}: ProductGalleryProps) {
  const [index, setIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  // Kept for the visit, so going back to a product does not refetch its reel
  // and slide the video into the gallery late.
  const reelKey = `product-reels:${productId}`;
  const [reel, setReel] = useState<HomeReel | null>(
    () => peekCached<HomeReel[]>(reelKey)?.[0] ?? null
  );
  const stripRef = useRef<HTMLDivElement>(null);
  const stripVideoRef = useRef<HTMLVideoElement>(null);

  // Counted once per product: the event marks that the shopper looked past
  // the cover, not every photo they flicked through.
  const swipedFor = useRef<string | null>(null);
  const noteSwipe = (next: number) => {
    if (next === index || swipedFor.current === productId) return;
    swipedFor.current = productId;
    trackClarity(ClarityEvents.PRODUCT_IMAGE_SWIPED);
  };

  useEffect(() => {
    loadCached(reelKey, () => getProductReels(productId))
      .then((reels) => setReel(reels[0] ?? null))
      .catch(() => {
        /* photos only */
      });
  }, [productId, reelKey]);

  const media: Media[] = images.map((src, i) => ({
    kind: 'image',
    // A listing can repeat a photo; number the repeats.
    key: `photo-${src}-${images.slice(0, i).filter((s) => s === src).length}`,
    src,
  }));
  if (reel) {
    media.splice(Math.min(1, media.length), 0, {
      kind: 'video',
      key: `video-${reel.id}`,
      reel,
    });
  }
  const videoIndex = media.findIndex((m) => m.kind === 'video');
  const current = media[index];

  const slides: Slide[] = media.map((m) =>
    m.kind === 'image'
      ? { src: m.src }
      : {
          type: 'video',
          poster: m.reel.thumbnail_url,
          width: m.reel.width ?? 1080,
          height: m.reel.height ?? 1920,
          sources: [{ src: m.reel.video_url, type: 'video/mp4' }],
        }
  );

  const openLightbox = (i: number) => {
    setIndex(i);
    setLightboxOpen(true);
  };

  // Phones: bring the video slide into view and start it.
  const showStripVideo = () => {
    const strip = stripRef.current;
    if (!strip) return;
    strip.scrollTo({ left: videoIndex * strip.clientWidth, behavior: 'smooth' });
    stripVideoRef.current?.play().catch(() => {
      /* the tap on its own controls will start it */
    });
  };

  return (
    <>
      {/* Phones */}
      <div className="relative md:hidden">
        <div
          ref={stripRef}
          onScroll={(e) => {
            const strip = e.currentTarget;
            const next = Math.round(strip.scrollLeft / strip.clientWidth);
            if (next !== index) {
              noteSwipe(next);
              setIndex(next);
              if (next !== videoIndex) stripVideoRef.current?.pause();
            }
          }}
          className="hide-scrollbar flex snap-x snap-mandatory overflow-x-auto rounded-[28px]"
        >
          {media.length > 0 ? (
            media.map((m, i) =>
              m.kind === 'image' ? (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => openLightbox(i)}
                  aria-label={`Zoom photo ${i + 1} of ${media.length}`}
                  className={`${tint} relative aspect-[4/5] w-full shrink-0 snap-center`}
                >
                  <Image
                    src={m.src}
                    alt={i === 0 ? title : ''}
                    fill
                    priority={i === 0}
                    className="object-cover"
                    sizes="100vw"
                  />
                </button>
              ) : (
                <div
                  key={m.key}
                  className="bg-primary relative aspect-[4/5] w-full shrink-0 snap-center"
                >
                  <video
                    ref={stripVideoRef}
                    src={m.reel.video_url}
                    poster={m.reel.thumbnail_url}
                    controls
                    playsInline
                    preload="none"
                    className="h-full w-full object-contain"
                  />
                </div>
              )
            )
          ) : (
            <NoPhoto tint={tint} />
          )}
        </div>
        <BackButton className="bg-surface absolute top-3 left-3" />
        <button
          type="button"
          aria-label="Share"
          onClick={() => shareProduct(shareUrl, title, 'product')}
          className={`${PHOTO_BUTTON} absolute top-3 right-3`}
        >
          <Share className="h-[18px] w-[18px]" strokeWidth={2} />
        </button>
        {reel && current?.kind !== 'video' && (
          <WatchButton onClick={showStripVideo} />
        )}
        {media.length > 1 && (
          <span aria-hidden className="absolute right-4 bottom-[26px] flex gap-[5px]">
            {media.map((m, i) => (
              <span
                key={m.key}
                className={`h-[7px] w-[7px] rounded-full ${
                  i === index ? 'bg-primary' : 'bg-surface'
                }`}
              />
            ))}
          </span>
        )}
      </div>

      {/* Tablets and up */}
      <div className="hidden flex-col gap-2.5 md:flex">
        <div className="relative">
          {!current ? (
            <NoPhoto tint={tint} />
          ) : current.kind === 'image' ? (
            <button
              type="button"
              onClick={() => openLightbox(index)}
              aria-label="Zoom photo"
              className={`${tint} relative block aspect-[4/5] w-full cursor-zoom-in overflow-hidden rounded-[22px]`}
            >
              <Image
                src={current.src}
                alt={title}
                fill
                priority={index === 0}
                className="object-cover"
                sizes="(max-width: 1100px) 50vw, 500px"
              />
            </button>
          ) : (
            <div className="bg-primary relative aspect-[4/5] w-full overflow-hidden rounded-[22px]">
              {/* Picked from a thumbnail or "Watch video", so it may start. */}
              <video
                key={current.reel.id}
                src={current.reel.video_url}
                poster={current.reel.thumbnail_url}
                controls
                autoPlay
                playsInline
                className="h-full w-full object-contain"
              />
            </div>
          )}

          {current?.kind === 'video' && (
            <button
              type="button"
              aria-label="Open full screen"
              onClick={() => openLightbox(index)}
              className={`${PHOTO_BUTTON} absolute top-3.5 right-3.5`}
            >
              <Maximize2 className="h-[18px] w-[18px]" strokeWidth={2} />
            </button>
          )}
          {reel && current?.kind === 'image' && (
            <WatchButton
              onClick={() => setIndex(videoIndex)}
              duration={formatDuration(reel.duration_ms)}
            />
          )}
          {media.length > 1 && current?.kind === 'image' && (
            <span className="bg-surface text-primary absolute right-3.5 bottom-3.5 rounded-full px-3 py-[9px] text-xs font-bold">
              {index + 1} / {media.length}
            </span>
          )}
        </div>

        {media.length > 1 && (
          <div role="group" aria-label="Photos and video" className="grid grid-cols-5 gap-2">
            {media.map((m, i) => (
              <button
                key={m.key}
                type="button"
                onClick={() => {
                  noteSwipe(i);
                  setIndex(i);
                }}
                aria-label={m.kind === 'image' ? `Photo ${i + 1}` : 'Video'}
                aria-pressed={i === index}
                className={`${tint} relative aspect-square cursor-pointer overflow-hidden rounded-xl border-2 ${
                  i === index ? 'border-primary' : 'border-transparent'
                }`}
              >
                <Image
                  src={m.kind === 'image' ? m.src : m.reel.thumbnail_url}
                  alt=""
                  fill
                  className="object-cover"
                  sizes="100px"
                />
                {m.kind === 'video' && (
                  <span className="bg-primary/45 text-surface absolute inset-0 flex items-center justify-center">
                    <PlayIcon size={16} />
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      <Lightbox
        open={lightboxOpen}
        close={() => setLightboxOpen(false)}
        slides={slides}
        index={index}
        on={{
          view: ({ index: viewed }) => {
            noteSwipe(viewed);
            setIndex(viewed);
            stripRef.current?.scrollTo({ left: viewed * stripRef.current.clientWidth });
          },
        }}
        plugins={[Zoom, Video]}
        zoom={{ maxZoomPixelRatio: 4, scrollToZoom: true }}
        video={{ playsInline: true }}
      />
    </>
  );
}

function WatchButton({
  onClick,
  duration,
}: {
  onClick: () => void;
  duration?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="bg-surface text-primary absolute bottom-3.5 left-3 inline-flex h-[38px] cursor-pointer items-center gap-1.5 rounded-full pr-3.5 pl-2.5 text-xs font-bold md:left-3.5 md:h-10 md:text-[13px]"
    >
      <PlayIcon size={12} />
      Watch video
      {duration && <span>· {duration}</span>}
    </button>
  );
}

function NoPhoto({ tint }: { tint: string }) {
  return (
    <div className={`${tint} text-muted flex aspect-[4/5] w-full items-center justify-center rounded-[22px] text-sm`}>
      No photo
    </div>
  );
}
