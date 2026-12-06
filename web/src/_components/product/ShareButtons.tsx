'use client';

import { Link2, Share } from 'lucide-react';
import { copyLink, shareProduct } from './share';

const BUTTON =
  'text-primary hover:bg-fill flex h-12 w-12 cursor-pointer items-center justify-center rounded-full transition-colors';

export default function ShareButtons({ url, title }: { url: string; title: string }) {
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        aria-label="Share"
        onClick={() => shareProduct(url, title, 'product')}
        className={BUTTON}
      >
        <Share className="h-5 w-5" strokeWidth={2} />
      </button>
      <button
        type="button"
        aria-label="Copy link"
        onClick={() => copyLink(url, 'product')}
        className={BUTTON}
      >
        <Link2 className="h-5 w-5" strokeWidth={2} />
      </button>
    </div>
  );
}
