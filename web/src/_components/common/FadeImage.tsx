'use client';

import Image, { type ImageProps } from 'next/image';
import { useState } from 'react';

type FadeImageProps = Omit<ImageProps, 'fill' | 'placeholder' | 'blurDataURL'> & {
  /** The pulse colour; the default suits light card backgrounds. */
  pulseClassName?: string;
};

/**
 * A lazy `fill` photo for cards: a pulsing placeholder holds its spot until it
 * loads. Put it inside a positioned box with the card's shape, so the
 * placeholder is that shape too.
 *
 * The pulse sits behind the photo, which is never hidden: the server HTML
 * shows each photo the moment it arrives, without waiting for hydration. The
 * pulse is removed once loaded so it stops animating. A photo that fails is
 * dropped, leaving the box's own background instead of a broken-image icon.
 */
export default function FadeImage({
  alt,
  className = '',
  pulseClassName = 'bg-primary/5',
  loading = 'lazy',
  onLoad,
  onError,
  ...props
}: FadeImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  if (failed) return null;

  return (
    <>
      {!loaded && (
        <span aria-hidden className={`${pulseClassName} absolute inset-0 animate-pulse`} />
      )}
      <Image
        {...props}
        alt={alt}
        fill
        loading={loading}
        // A photo already in the browser cache can finish before React
        // attaches onLoad, so a complete <img> counts as loaded too.
        ref={(img) => {
          if (img?.complete) setLoaded(true);
        }}
        onLoad={(event) => {
          setLoaded(true);
          onLoad?.(event);
        }}
        onError={(event) => {
          setFailed(true);
          onError?.(event);
        }}
        className={className}
      />
    </>
  );
}
