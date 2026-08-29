'use server'

import {
  RELIEF_CAMPAIGN_SLUG,
  RELIEF_COD_CHARGE,
  RELIEF_DESTINATION_BRANCH,
  RELIEF_ITEMS,
  RELIEF_NCM_INSTRUCTION,
  RELIEF_PACKAGE_PREFIX,
} from '@/lib/constants/relief-campaign'
import {
  createNCMOrder,
  fetchNCMBranches,
  getNCMDeliveryCharges,
  type NCMBranch,
  type NCMDeliveryType,
} from '@/lib/ncm/client'
import { createServiceRoleClient } from '@/lib/supabase/server'
import {
  cleanNepaliPhone,
  reliefDonationSchema,
  type ReliefDonationFormData,
} from '@/lib/validations/relief-donation'

export interface CreateReliefDonationResult {
  success: boolean
  error?: string
  data?: {
    ncmOrderId: number
    deliveryType: string
    deliveryCharge: number
    destinationBranch: string
    pickupBranch: string
  }
}

/** Public branch list for the pickup picker. The API token never leaves the server. */
export async function getReliefPickupBranches(): Promise<NCMBranch[]> {
  const result = await fetchNCMBranches()
  if (!result.success) {
    console.error('Failed to load NCM branches for relief page:', result.error)
    return []
  }
  // The destination hub is where parcels land, not where they start.
  return result.data.filter((branch) => branch.name !== RELIEF_DESTINATION_BRANCH)
}

/** What NCM would charge to move this parcel to the hub: the cost we absorb. */
export async function getReliefShippingEstimate(
  pickupBranch: string,
  deliveryType: 'Branch2Branch' | 'Door2Branch'
): Promise<{ success: boolean; charge?: number }> {
  if (!pickupBranch) return { success: false }

  const result = await getNCMDeliveryCharges(
    pickupBranch,
    RELIEF_DESTINATION_BRANCH,
    deliveryType
  )
  if (!result.success) return { success: false }

  // NCM has returned this under a few different keys over the years.
  const raw = result.data as Record<string, unknown>
  const charge = [raw.charge, raw.delivery_charge, raw.total_charge, raw.amount].find(
    (value) => value !== undefined && value !== null
  )
  // NCM returns the charge as a string, and the sandbox returns "0" because it
  // has no rate card configured. A zero is not worth rendering ("we cover the
  // Rs. 0 charge" reads as a bug), so treat it as no estimate available.
  const parsed = Number(charge)

  return Number.isFinite(parsed) && parsed > 0
    ? { success: true, charge: parsed }
    : { success: false }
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
  let data: ReliefDonationFormData
  try {
    data = await reliefDonationSchema.validate(input, {
      abortEarly: true,
      stripUnknown: true,
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Please check the form and try again.'
    return { success: false, error: message }
  }

  const phone = cleanNepaliPhone(data.donor_phone)
  const phone2 = data.donor_phone2 ? cleanNepaliPhone(data.donor_phone2) : undefined
  const deliveryType = data.delivery_type as NCMDeliveryType

  // Branch2Branch still needs an address field for NCM; the destination hub is
  // the meaningful one there, so send that rather than a blank string.
  const address =
    deliveryType === 'Door2Branch'
      ? (data.pickup_address as string)
      : `Drop-off at NCM ${data.pickup_branch}`

  const itemLabels = RELIEF_ITEMS.filter((item) =>
    data.item_categories.includes(item.id)
  ).map((item) => item.label)

  const packageName = `${RELIEF_PACKAGE_PREFIX}: ${
    itemLabels.slice(0, 3).join(', ') || 'relief goods'
  }`.slice(0, 120)

  const instruction = [
    RELIEF_NCM_INSTRUCTION,
    data.donor_note ? `Donor note: ${data.donor_note}` : null,
  ]
    .filter(Boolean)
    .join(' ')
    .slice(0, 500)

  const ncmResult = await createNCMOrder({
    name: data.donor_name.trim(),
    phone,
    ...(phone2 ? { phone2 } : {}),
    cod_charge: RELIEF_COD_CHARGE,
    address,
    fbranch: data.pickup_branch,
    branch: RELIEF_DESTINATION_BRANCH,
    package: packageName,
    vref_id: `RELIEF-${RELIEF_CAMPAIGN_SLUG}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`,
    instruction,
    delivery_type: deliveryType,
    weight: String(data.weight_kg),
  })

  if (!ncmResult.success) {
    return {
      success: false,
      error: `We could not book the courier: ${ncmResult.error}`,
    }
  }

  const ncmOrder = ncmResult.data

  try {
    const supabase = createServiceRoleClient()
    const { error } = await supabase.from('relief_donations').insert({
      campaign_slug: RELIEF_CAMPAIGN_SLUG,
      donor_name: data.donor_name.trim(),
      donor_phone: phone,
      donor_phone2: phone2 ?? null,
      donor_email: data.donor_email,
      pickup_branch: data.pickup_branch,
      pickup_address: deliveryType === 'Door2Branch' ? data.pickup_address : null,
      delivery_type: deliveryType,
      destination_branch: RELIEF_DESTINATION_BRANCH,
      item_categories: data.item_categories,
      package_description: packageName,
      weight_kg: data.weight_kg,
      donor_note: data.donor_note,
      ncm_order_id: ncmOrder.orderid,
      ncm_delivery_charge: ncmOrder.delivery_charge ?? null,
      ncm_delivery_type: ncmOrder.delivery_type ?? deliveryType,
      status: 'created',
    })

    if (error) {
      // The parcel is already booked at NCM. Log everything needed to
      // reconstruct the row by hand rather than failing the donor.
      console.error('RELIEF DONATION ORPHANED: NCM order created but row insert failed', {
        ncmOrderId: ncmOrder.orderid,
        code: error.code,
        message: error.message,
        details: error.details,
      })
    }
  } catch (error) {
    console.error('RELIEF DONATION ORPHANED: unexpected error after NCM order created', {
      ncmOrderId: ncmOrder.orderid,
      error,
    })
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
  }
}

/** Aggregate counts for the landing page. Never exposes a donor row. */
export async function getReliefDonationStats(): Promise<{
  parcelCount: number
  totalWeightKg: number
}> {
  try {
    const supabase = createServiceRoleClient()
    const { data, error } = await supabase.rpc('get_relief_donation_stats', {
      p_campaign_slug: RELIEF_CAMPAIGN_SLUG,
    })

    if (error) {
      console.error('Failed to load relief donation stats:', error)
      return { parcelCount: 0, totalWeightKg: 0 }
    }

    const row = Array.isArray(data) ? data[0] : data
    return {
      parcelCount: Number(row?.parcel_count ?? 0),
      totalWeightKg: Number(row?.total_weight_kg ?? 0),
    }
  } catch (error) {
    console.error('Failed to load relief donation stats:', error)
    return { parcelCount: 0, totalWeightKg: 0 }
  }
}
