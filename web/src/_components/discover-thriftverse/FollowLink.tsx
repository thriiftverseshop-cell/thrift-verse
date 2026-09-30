'use client';

import { copyToClipboard } from '@/utils/clipboard';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';

interface FollowLinkProps {
  /** Platform name, for the accessible labels. */
  label: string;
  url: string;
}

/** https://www.youtube.com/@x -> youtube.com/@x: the part people recognise. */
function displayUrl(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '');
}

/**
 * Our own profile on this platform, sat right under the field asking for
 * theirs - so following, then pasting their link back, is one motion.
 */
export default function FollowLink({ label, url }: FollowLinkProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyToClipboard(url);
    if (!ok) {
      toast.error('Could not copy the link.');
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="mt-2 flex items-center gap-2 rounded-lg px-3 py-2 text-xs"
      style={{ background: 'rgba(212,163,115,0.06)', border: '1px solid var(--dt-line)' }}
    >
      <span className="shrink-0 text-white/35">Follow us:</span>
      <span className="min-w-0 flex-1 truncate font-medium text-white/65" title={url}>
        {displayUrl(url)}
      </span>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Open Thriftverse on ${label}`}
        className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 font-semibold text-[var(--dt-gold)]/80 transition-colors hover:bg-white/5 hover:text-[var(--dt-gold)]"
      >
        Follow
        <ExternalLink className="h-3 w-3" />
      </a>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? 'Link copied' : `Copy Thriftverse ${label} link`}
        className="inline-flex shrink-0 cursor-pointer items-center rounded-md p-1.5 text-white/40 transition-colors hover:bg-white/5 hover:text-white/80"
      >
        {copied ? <Check className="h-3.5 w-3.5 text-[var(--dt-gold)]" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}
