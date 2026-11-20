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
      className={`bg-tint-sage flex items-center gap-3 rounded-[20px] px-4 py-3 ${className}`}
    >
      <span className="bg-surface flex h-10 w-10 shrink-0 items-center justify-center rounded-full">
        <Truck className="text-primary h-5 w-5" strokeWidth={2} />
      </span>
      <div className="min-w-0">
        <p className="text-primary text-sm font-bold">
          {campaign.name} · Free delivery{methodText}
          {minText}
        </p>
        {campaign.description ? (
          <p className="text-muted truncate text-xs">
            {campaign.description}
          </p>
        ) : null}
      </div>
    </div>
  );
}
