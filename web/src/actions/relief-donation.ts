'use server';

import {
  RELIEF_CAMPAIGN_SLUG,
  RELIEF_COD_CHARGE,
  RELIEF_DELIVERY_TYPE,
  RELIEF_DESTINATION_ADDRESS,
  RELIEF_DESTINATION_BRANCH,
  RELIEF_ITEMS,
  RELIEF_NCM_INSTRUCTION,
  RELIEF_OTHER_ITEM_ID,
  RELIEF_PACKAGE_PREFIX,
  RELIEF_RECEIVER_NAME,
  RELIEF_RECEIVER_PHONE,
  type ReliefDeliveryType,
} from '@/lib/constants/relief-campaign';
import {
  createNCMOrder,
  fetchNCMBranches,
  getNCMDeliveryCharges,
  type NCMBranch,
  type NCMDeliveryType,
} from '@/lib/ncm/client';
import { createServiceRoleClient } from '@/lib/supabase/server';
import {
  cleanNepaliPhone,
  reliefDonationSchema,
  type ReliefDonationFormData,
} from '@/lib/validations/relief-donation';

export interface CreateReliefDonationResult {
  success: boolean;
  error?: string;
  data?: {
    ncmOrderId: number;
    deliveryType: string;
    deliveryCharge: number;
    destinationBranch: string;
    pickupBranch: string;
  };
}

/** Public branch list for the pickup picker. The API token never leaves the server. */
export async function getReliefPickupBranches(): Promise<NCMBranch[]> {
  const result = await fetchNCMBranches();
  if (!result.success) {
    console.error('Failed to load NCM branches for relief page:', result.error);
    return [];
  }
  // The destination hub is where parcels land, not where they start.
  return result.data.filter(
    (branch) => branch.name !== RELIEF_DESTINATION_BRANCH
  );
}

/** What NCM would charge to move this parcel to the hub: the cost we absorb. */
export async function getReliefShippingEstimate(
  pickupBranch: string,
  deliveryType: ReliefDeliveryType
): Promise<{ success: boolean; charge?: number }> {
  if (!pickupBranch) return { success: false };

  const result = await getNCMDeliveryCharges(
    pickupBranch,
    RELIEF_DESTINATION_BRANCH,
    deliveryType
  );
  if (!result.success) return { success: false };

  // NCM has returned this under a few different keys over the years.
  const raw = result.data as Record<string, unknown>;
  const charge = [
    raw.charge,
    raw.delivery_charge,
    raw.total_charge,
    raw.amount,
  ].find((value) => value !== undefined && value !== null);
  // NCM returns the charge as a string, and the sandbox returns "0" because it
  // has no rate card configured. A zero is not worth rendering ("we cover the
  // Rs. 0 charge" reads as a bug), so treat it as no estimate available.
  const parsed = Number(charge);

  return Number.isFinite(parsed) && parsed > 0
    ? { success: true, charge: parsed }
    : { success: false };
}

/**
 * NCM enforces undocumented length limits and rejects the whole booking when a
 * field is over. Each one below was found the hard way, in production:
 *   vref_id     -> "Vendor Reference ID Too Long" at 45 characters
 *   instruction -> "Instruction Too Long. 100 characters maximum."
 * The package cap is not confirmed by an error, so it is set to the same 100
 * as the instruction rather than guessed higher.
 */
const NCM_INSTRUCTION_MAX_LENGTH = 100;
const NCM_PACKAGE_MAX_LENGTH = 100;

/**
 * Package label listing what is in the parcel, e.g.
 * "THRIFTVERSE RELIEF: Blankets & warm bedding, Raincoats & umbrellas".
 *
 * Packs in as many item labels as fit rather than truncating mid-word, so the
 * warehouse never reads a label ending in "Warm clothes: jack".
 */
function buildPackageName(itemLabels: string[]): string {
  const prefix = `${RELIEF_PACKAGE_PREFIX}: `;
  const budget = NCM_PACKAGE_MAX_LENGTH - prefix.length;

  const chosen: string[] = [];
  for (const label of itemLabels) {
    const candidate = [...chosen, label].join(', ');
    if (candidate.length > budget) break;
    chosen.push(label);
  }

  if (chosen.length === 0) {
    // Even one label did not fit, or nothing was selected.
    return `${prefix}relief goods`.slice(0, NCM_PACKAGE_MAX_LENGTH);
  }

  const more = itemLabels.length - chosen.length;
  const withMore = `${prefix}${chosen.join(', ')} +${more}`;
  return more > 0 && withMore.length <= NCM_PACKAGE_MAX_LENGTH
    ? withMore
    : `${prefix}${chosen.join(', ')}`;
}

/**
 * NCM caps the length of vref_id and does not document the limit: a
 * 45-character value came back as "vref_id: Vendor Reference ID Too Long".
 * Keep it short, and truncate defensively so a future edit to the format
 * cannot silently break booking again.
 */
const NCM_VREF_MAX_LENGTH = 20;

/**
 * Short, unique vendor reference for a relief parcel, e.g. "TVR-mgk2x9f4qz".
 *
 * Base36 milliseconds plus three random characters: unique per millisecond,
 * with the random suffix covering two donors submitting in the same one. The
 * campaign is not encoded here because it does not fit; the package label and
 * delivery instruction both already say this is a relief parcel.
 */
function buildReliefVrefId(): string {
  const stamp = Date.now().toString(36);
  const suffix = Math.random().toString(36).slice(2, 5);
  return `TVR-${stamp}${suffix}`.slice(0, NCM_VREF_MAX_LENGTH);
}

/**
 * Create the NCM shipment for a donated parcel, then record it.
 *
 * Order matters: NCM has no cancel API, so the shipment is created first and
 * the row is written after. If the insert fails we still return success with
 * the NCM id: the parcel is genuinely moving, and the donor must not be told
 * to send it twice. The failed row is logged loudly for manual reconciliation.
 */
export async function createReliefDonation(
  input: ReliefDonationFormData
): Promise<CreateReliefDonationResult> {
  // Re-validate server-side. The client schema is a convenience, not a gate.
  let data: ReliefDonationFormData;
  try {
    data = await reliefDonationSchema.validate(input, {
      abortEarly: true,
      stripUnknown: true,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Please check the form and try again.';
    return { success: false, error: message };
  }

  const phone = cleanNepaliPhone(data.donor_phone);
  const phone2 = data.donor_phone2
    ? cleanNepaliPhone(data.donor_phone2)
    : undefined;
  // Branch drop-off is the only mode offered. The address NCM wants is the
  // consignee's, and the consignee is us at the hub, not the donor.
  const deliveryType: NCMDeliveryType = RELIEF_DELIVERY_TYPE;
  const address = RELIEF_DESTINATION_ADDRESS;

  const itemLabels = RELIEF_ITEMS.filter((item) =>
    data.item_categories.includes(item.id)
  ).map((item) => item.label);

  // Whatever the donor typed into "Something else" is a real part of the
  // contents, so it belongs on the package label alongside the fixed
  // categories. buildPackageName drops it if there is no room.
  if (data.item_categories.includes(RELIEF_OTHER_ITEM_ID) && data.item_other) {
    itemLabels.push(data.item_other);
  }

  const packageName = buildPackageName(itemLabels);

  // The donor's note is deliberately NOT sent to NCM. It is a note for our
  // sorting team ("sizes, quantities, anything we should know"), not for the
  // courier, and it is already stored on the row in `donor_note`. Appending it
  // here is what pushed this field past NCM's 100 character limit.
  const instruction = RELIEF_NCM_INSTRUCTION.slice(
    0,
    NCM_INSTRUCTION_MAX_LENGTH
  );

  const ncmResult = await createNCMOrder({
    // Consignee, not sender: every parcel is delivered to Thriftverse at the
    // hub. The donor's own name and number are kept on our row, never sent.
    name: RELIEF_RECEIVER_NAME,
    phone: RELIEF_RECEIVER_PHONE,
    cod_charge: RELIEF_COD_CHARGE,
    address,
    fbranch: data.pickup_branch,
    branch: RELIEF_DESTINATION_BRANCH,
    package: packageName,
    vref_id: buildReliefVrefId(),
    instruction,
    delivery_type: deliveryType,
    weight: String(data.weight_kg),
  });

  if (!ncmResult.success) {
    return {
      success: false,
      error: `We could not book the courier: ${ncmResult.error}`,
    };
  }

  const ncmOrder = ncmResult.data;

  try {
    const supabase = createServiceRoleClient();
    const { error } = await supabase.from('relief_donations').insert({
      campaign_slug: RELIEF_CAMPAIGN_SLUG,
      donor_name: data.donor_name.trim(),
      donor_phone: phone,
      donor_phone2: phone2 ?? null,
      donor_email: data.donor_email,
      pickup_branch: data.pickup_branch,
      pickup_address: null,
      delivery_type: deliveryType,
      destination_branch: RELIEF_DESTINATION_BRANCH,
      item_categories: data.item_categories,
      item_other: data.item_other,
      package_description: packageName,
      weight_kg: data.weight_kg,
      donor_note: data.donor_note,
      ncm_order_id: ncmOrder.orderid,
      ncm_delivery_charge: ncmOrder.delivery_charge ?? null,
      ncm_delivery_type: ncmOrder.delivery_type ?? deliveryType,
      status: 'created',
    });

    if (error) {
      // The parcel is already booked at NCM. Log everything needed to
      // reconstruct the row by hand rather than failing the donor.
      console.error(
        'RELIEF DONATION ORPHANED: NCM order created but row insert failed',
        {
          ncmOrderId: ncmOrder.orderid,
          code: error.code,
          message: error.message,
          details: error.details,
        }
      );
    }
  } catch (error) {
    console.error(
      'RELIEF DONATION ORPHANED: unexpected error after NCM order created',
      {
        ncmOrderId: ncmOrder.orderid,
        error,
      }
    );
  }

  return {
    success: true,
    data: {
      ncmOrderId: ncmOrder.orderid,
      deliveryType: ncmOrder.delivery_type ?? deliveryType,
      deliveryCharge: ncmOrder.delivery_charge ?? 0,
      destinationBranch: RELIEF_DESTINATION_BRANCH,
      pickupBranch: data.pickup_branch,
    },
  };
}

export interface ReliefDonorRow {
  donor_name: string;
  ncm_order_id: number | null;
  created_at: string;
}

/**
 * Public donor list for /donate/donors.
 *
 * SECURITY: the select below is an explicit whitelist and must stay that way.
 * This runs on the service-role client, which bypasses RLS, so a `select('*')`
 * here would publish donor phone numbers and home addresses on a public page.
 * Add a column only if it is genuinely safe for anyone on the internet to read.
 */
export async function getReliefDonorList(): Promise<ReliefDonorRow[]> {
  try {
    const supabase = createServiceRoleClient();

    const { data, error } = await supabase
      .from('relief_donations')
      // Whitelist. Never widen this to '*'. See note above.
      .select('donor_name, ncm_order_id, created_at')
      .eq('campaign_slug', RELIEF_CAMPAIGN_SLUG)
      .neq('status', 'cancelled')
      .not('ncm_order_id', 'is', null)
      .order('created_at', { ascending: false })
      .limit(500);

    if (error) {
      console.error('Failed to load relief donor list:', error);
      return [];
    }

    return (data as ReliefDonorRow[]) ?? [];
  } catch (error) {
    console.error('Failed to load relief donor list:', error);
    return [];
  }
}

/** Aggregate counts for the landing page. Never exposes a donor row. */
export async function getReliefDonationStats(): Promise<{
  parcelCount: number;
  totalWeightKg: number;
}> {
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase.rpc('get_relief_donation_stats', {
      p_campaign_slug: RELIEF_CAMPAIGN_SLUG,
    });

    if (error) {
      console.error('Failed to load relief donation stats:', error);
      return { parcelCount: 0, totalWeightKg: 0 };
    }

    const row = Array.isArray(data) ? data[0] : data;
    return {
      parcelCount: Number(row?.parcel_count ?? 0),
      totalWeightKg: Number(row?.total_weight_kg ?? 0),
    };
  } catch (error) {
    console.error('Failed to load relief donation stats:', error);
    return { parcelCount: 0, totalWeightKg: 0 };
  }
}
