'use client';

import type { WatchReel } from '@/actions/reels';
import FadeImage from '@/_components/common/FadeImage';
import { useEffect, useRef, useState } from 'react';
import { setVideoMuted, useVideoMuted } from './watch-utils';

/** Play state for one video, shared with the controls drawn over it. */
export function useReelPlayback() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(false);
  const [time, setTime] = useState({ current: 0, duration: 0 });

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play();
    else video.pause();
  };

  return { videoRef, paused, setPaused, time, setTime, togglePlay };
}

export type ReelPlayback = ReturnType<typeof useReelPlayback>;

interface ReelMediaProps {
  reel: WatchReel;
  /** The video on screen plays; most others are just their poster. */
  active: boolean;
  /** The next one down loads ahead, paused, so it starts the moment it lands. */
  ready?: boolean;
  playback: ReelPlayback;
  sizes: string;
}

/** The poster, with the video over it once this one is the one playing. */
export default function ReelMedia({
  reel,
  active,
  ready = false,
  playback,
  sizes,
}: ReelMediaProps) {
  const muted = useVideoMuted();
  const [failed, setFailed] = useState(false);
  const { videoRef, setPaused, setTime, togglePlay } = playback;
  // Fills the frame like the full-screen feeds it sits among; only a sideways
  // video would lose too much to the crop.
  const fit =
    reel.width && reel.height && reel.width > reel.height
      ? 'object-contain'
      : 'object-cover';

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (active) {
      video.play().catch(() => {
        // Browsers block autoplay with sound until the visitor has interacted
        // with the page: retry muted so the video still plays.
        if (!video.muted) {
          setVideoMuted(true);
          video.muted = true;
          video.play().catch(() => setPaused(true));
        } else {
          setPaused(true);
        }
      });
    } else {
      video.pause();
      video.currentTime = 0;
    }
  }, [active, videoRef, setPaused]);

  return (
    <>
      <FadeImage
        src={reel.thumbnail_url}
        alt=""
        loading={active ? 'eager' : 'lazy'}
        pulseClassName="bg-surface/10"
        className={fit}
        sizes={sizes}
      />
      {(active || ready) && !failed && (
        <video
          ref={videoRef}
          src={reel.video_url}
          muted={muted}
          loop
          playsInline
          preload="auto"
          onClick={togglePlay}
          onPlay={() => setPaused(false)}
          onPause={() => setPaused(true)}
          onError={() => setFailed(true)}
          onLoadedMetadata={(e) =>
            setTime({ current: 0, duration: e.currentTarget.duration })
          }
          onTimeUpdate={(e) =>
            setTime({
              current: e.currentTarget.currentTime,
              duration: e.currentTarget.duration,
            })
          }
          className={`absolute inset-0 h-full w-full cursor-pointer ${fit}`}
        />
      )}
      {failed && (
        <span className="bg-primary/70 absolute inset-x-0 top-[40%] px-6 py-3 text-center text-[13px]">
          This video couldn’t be played.
        </span>
      )}
    </>
  );
}
