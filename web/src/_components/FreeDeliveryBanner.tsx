'use client';

import { useFreeDeliveryCampaign } from '@/hooks/useFreeDeliveryCampaign';
import { Truck } from 'lucide-react';

/**
 * Announces the running free-delivery campaign, or renders nothing when there
 * isn't one.
 *
 * Deliberately not a link or a button: a campaign is automatic and
 * platform-wide, so there is no code to copy and nowhere useful to send the
 * shopper — it applies to whatever they were already going to buy. Its job is
 * to say the offer is on.
 *
 * The conditions line is derived from the campaign's own fields rather than
 * from free text, so the promise always matches what checkout will actually do.
 * The admin's `description` is shown underneath when set.
 */
export default function FreeDeliveryBanner({
  className = '',
}: {
  className?: string;
}) {
  const { campaign } = useFreeDeliveryCampaign();

  if (!campaign) return null;

  // 'home' + 'branch' is every method we offer, so naming them adds nothing.
  const bothMethods = campaign.deliveryMethods.length > 1;
  const methodText = bothMethods
    ? ''
    : campaign.deliveryMethods[0] === 'home'
      ? ' on home delivery'
      : ' on branch pickup';

  const minText =
    campaign.minOrderAmount != null
      ? ` on orders over NPR ${campaign.minOrderAmount.toLocaleString()}`
      : '';

  return (
    <div
      className={`flex items-center gap-3 rounded-2xl border border-emerald-600/20 bg-emerald-600/10 px-4 py-3 ${className}`}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600">
        <Truck className="h-5 w-5 text-white" strokeWidth={2.5} />
      </span>
      <div className="min-w-0">
        <p className="text-primary text-sm font-bold">
          {campaign.name} · Free delivery{methodText}
          {minText}
        </p>
        {campaign.description ? (
          <p className="text-primary/60 truncate text-xs">
            {campaign.description}
          </p>
        ) : null}
      </div>
    </div>
  );
}
