import { copyToClipboard } from '@/utils/clipboard';
import toast from 'react-hot-toast';

export async function copyLink(url: string) {
  if (await copyToClipboard(url)) toast.success('Link copied');
  else toast.error('Couldn’t copy the link');
}

/** The system share sheet where there is one, otherwise a copied link. */
export async function shareProduct(url: string, title: string) {
  if (navigator.share) {
    try {
      await navigator.share({ title, url });
      return;
    } catch (error) {
      // Dismissing the share sheet is not a failure worth a fallback.
      if ((error as Error).name === 'AbortError') return;
    }
  }
  await copyLink(url);
}
