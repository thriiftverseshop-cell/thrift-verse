'use client';

import { Check } from 'lucide-react';
import Link from 'next/link';

interface PolicyAcceptanceProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Shown in red when the buyer tries to place an order without accepting */
  error?: string | null;
}

/**
 * Mandatory terms + return/refund acceptance shown on the final checkout step.
 * Policy links open in a new tab so the in-memory checkout state is preserved.
 */
export default function PolicyAcceptance({
  checked,
  onChange,
  error,
}: PolicyAcceptanceProps) {
  return (
    <div>
      <label
        className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors ${
          error && !checked
            ? 'border-red-400 bg-red-50/60'
            : checked
              ? 'border-secondary bg-secondary/10'
              : 'border-border/30 bg-surface/50 hover:border-secondary/50'
        }`}
      >
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="sr-only"
        />
        <span
          aria-hidden="true"
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${
            checked
              ? 'border-primary bg-primary text-surface'
              : 'border-primary/30 bg-surface'
          }`}
        >
          {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
        </span>
        <span className="text-primary/80 text-sm leading-relaxed">
          I have read and agree to the{' '}
          <Link
            href="/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:text-secondary font-semibold underline underline-offset-2"
            onClick={(event) => event.stopPropagation()}
          >
            Terms of Service
          </Link>{' '}
          and the{' '}
          <Link
            href="/return-refund-policy"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:text-secondary font-semibold underline underline-offset-2"
            onClick={(event) => event.stopPropagation()}
          >
            Return &amp; Refund Policy
          </Link>
          . I understand that return windows and eligibility depend on the
          product category, and that some items are final sale.
        </span>
      </label>

      {error && !checked && (
        <p className="mt-2 text-sm text-red-500">{error}</p>
      )}
    </div>
  );
}
