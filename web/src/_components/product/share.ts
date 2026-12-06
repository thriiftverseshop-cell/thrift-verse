import { ClarityEvents, trackClarity } from '@/lib/analytics/clarity';
import { copyToClipboard } from '@/utils/clipboard';
import toast from 'react-hot-toast';

/** What is being shared, for analytics. Counted only once the share went out. */
export type ShareTarget = 'product' | 'store' | 'reel';

const SHARED_EVENT = {
  product: ClarityEvents.PRODUCT_SHARED,
  store: ClarityEvents.STORE_SHARED,
  reel: ClarityEvents.REEL_SHARED,
} as const;

function trackShared(target?: ShareTarget) {
  if (target) trackClarity(SHARED_EVENT[target], { share_target: target });
}

export async function copyLink(url: string, target?: ShareTarget) {
  if (await copyToClipboard(url)) {
    toast.success('Link copied');
    trackShared(target);
  } else {
    toast.error('Couldn’t copy the link');
  }
}

/** The system share sheet where there is one, otherwise a copied link. */
export async function shareProduct(url: string, title: string, target?: ShareTarget) {
  if (navigator.share) {
    try {
      await navigator.share({ title, url });
      trackShared(target);
      return;
    } catch (error) {
      // Dismissing the share sheet is not a failure worth a fallback.
      if ((error as Error).name === 'AbortError') return;
    }
  }
  await copyLink(url, target);
}
