'use client';

import { unlockOrder } from '@/actions/order-access';
import { ClarityEvents, trackClarity } from '@/lib/analytics/clarity';
import { Lock } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

/**
 * Shown in place of an order opened without its key: an older email link, or
 * an id someone pasted. The mobile number it was placed with opens it.
 */
export default function OrderAccessGate({
  orderId,
  view,
}: {
  orderId: string;
  view?: string;
}) {
  const router = useRouter();
  const [mobile, setMobile] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mobile.trim()) {
      setError('Enter the mobile number you ordered with.');
      return;
    }
    setChecking(true);
    setError(null);
    const result = await unlockOrder(orderId, mobile);
    if (result.key) {
      trackClarity(ClarityEvents.ORDER_UNLOCKED);
      router.replace(`/order/${orderId}?view=${view === 'seller' ? 'seller' : 'buyer'}&k=${result.key}`);
    } else {
      setChecking(false);
      setError(result.error ?? 'Something went wrong. Please try again.');
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col items-center gap-4 px-6 pt-12 pb-[72px] text-center">
      <span aria-hidden className="bg-tint-butter flex h-[72px] w-[72px] items-center justify-center rounded-full">
        <Lock className="h-8 w-8" strokeWidth={2} />
      </span>
      <h1 className="text-[30px] font-extrabold tracking-[-0.03em]">Confirm it’s your order</h1>
      <p className="text-muted text-base leading-[1.6]">
        Order details include an address and phone number, so enter the mobile number this order
        was placed with.
      </p>
      <form onSubmit={submit} className="bg-panel flex w-full flex-col gap-2.5 rounded-[28px] p-5 text-left">
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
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
            disabled={checking}
            className="border-line bg-surface text-primary placeholder:text-muted focus:border-primary h-[52px] rounded-2xl border px-4 text-base font-normal outline-none"
          />
        </label>
        {error && (
          <p role="alert" className="text-deal-was text-sm font-medium">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={checking}
          className="bg-primary text-surface h-[52px] cursor-pointer rounded-full text-[15px] font-bold disabled:cursor-wait disabled:opacity-70"
        >
          {checking ? 'Checking…' : 'Show my order'}
        </button>
      </form>
    </main>
  );
}
