'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

interface RevealProps {
  children: ReactNode;
  className?: string;
  /** Stagger siblings, in ms. */
  delay?: number;
}

/**
 * Fades and lifts its children in the first time they scroll into view.
 * Content is fully visible in the server HTML and for anyone without
 * JavaScript or with reduced motion; it is only hidden on the client, and only
 * when it starts below the fold.
 */
export default function Reveal({
  children,
  className = '',
  delay = 0,
}: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'visible' | 'hidden' | 'shown'>('visible');

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;

    setState('hidden');
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setState('shown');
        observer.disconnect();
      },
      { rootMargin: '0px 0px -8% 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={
        state === 'visible' ? undefined : { transitionDelay: `${delay}ms` }
      }
      className={`${className} ${
        state === 'hidden'
          ? 'translate-y-5 opacity-0'
          : 'translate-y-0 opacity-100 transition-[opacity,translate] duration-700 ease-out'
      }`}
    >
      {children}
    </div>
  );
}
