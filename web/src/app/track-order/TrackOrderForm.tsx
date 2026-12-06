'use client';

import { findOrderByCodeOrId } from '@/actions/orders';
import { ClarityEvents, trackClarity } from '@/lib/analytics/clarity';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

const LABEL = 'flex flex-col gap-1.5 text-[13px] font-semibold';
const INPUT =
  'border-line bg-surface text-primary placeholder:text-muted focus:border-primary h-[52px] rounded-2xl border px-4 text-base font-normal outline-none disabled:opacity-60';

export default function TrackOrderForm() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [mobile, setMobile] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim() || !mobile.trim()) {
      setError('Enter your order code and the mobile number you ordered with.');
      return;
    }

    setLoading(true);
    setError(null);

    const result = await findOrderByCodeOrId(query, mobile);

    if (result) {
      trackClarity(ClarityEvents.ORDER_TRACKED);
      router.push(`/order/${result.id}?view=buyer&k=${result.key}`);
    } else {
      setLoading(false);
      trackClarity(ClarityEvents.ERROR_SHOWN);
      setError('No order matches that code and number. Please check them and try again.');
    }
  }

  return (
    <form
      role="search"
      aria-label="Find order"
      onSubmit={handleSubmit}
      className="bg-panel flex flex-col gap-3 rounded-[28px] p-5"
    >
      <div className="flex flex-wrap items-end gap-2.5">
        <label className={`${LABEL} min-w-0 flex-[1_1_240px]`}>
          Order code
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (error) setError(null);
            }}
            placeholder="#TV-260102-101528-VCBZ"
            autoComplete="off"
            disabled={loading}
            className={INPUT}
          />
        </label>
        <label className={`${LABEL} min-w-0 flex-[1_1_180px]`}>
          Mobile number used
          <input
            type="tel"
            value={mobile}
            onChange={(e) => {
              setMobile(e.target.value);
              if (error) setError(null);
            }}
            placeholder="98XXXXXXXX"
            autoComplete="tel-national"
            inputMode="tel"
            disabled={loading}
            className={INPUT}
          />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="bg-primary text-surface h-[52px] cursor-pointer rounded-full px-[26px] text-[15px] font-bold disabled:cursor-wait disabled:opacity-70"
        >
          {loading ? 'Searching…' : 'Track'}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-deal-was text-sm font-medium">
          {error}
        </p>
      )}
    </form>
  );
}
