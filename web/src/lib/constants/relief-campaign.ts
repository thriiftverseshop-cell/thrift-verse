// Rasuwa flood relief drive: single source of truth for the /donate page.
//
// Facts below are sourced from ReliefWeb, UN News and Save the Children
// reporting on the 26 August 2026 Bhote Koshi / Trishuli flash flood. They are
// rendered verbatim on a public page, so update the numbers and
// RELIEF_FACTS_AS_OF together. Never let a stale figure sit next to a fresh date.

export const RELIEF_CAMPAIGN_SLUG = 'rasuwa-flood-2026'

/**
 * Every donated parcel is addressed to this one NCM branch. Donors hand their
 * parcel to whichever branch is nearest them; Thriftverse collects everything
 * here in Kathmandu, sorts it, and convoys it up to the affected wards.
 *
 * TINKUNE is NCM's main Kathmandu hub (Jadibuti, by BG Futsal). Overridable so
 * the hub can be moved without a deploy. The branch name must match NCM's
 * branch list exactly, or order creation is rejected.
 */
export const RELIEF_DESTINATION_BRANCH =
  process.env.NCM_RELIEF_DESTINATION_BRANCH || 'TINKUNE'

export const RELIEF_DESTINATION_LABEL = 'NCM Tinkune, Kathmandu'
export const RELIEF_DESTINATION_ADDRESS = 'Tinkune, Jadibuti, Kathmandu'

/**
 * The consignee on every relief shipment.
 *
 * NCM's `name` / `phone` / `address` describe who RECEIVES the parcel, not who
 * sends it (the mobile app puts the buyer there). For this drive the receiver
 * is always us at the hub, so these are constant for every order. The donor is
 * the sender, and NCM's create endpoint has no sender fields, so their details
 * live on our row instead.
 */
export const RELIEF_RECEIVER_NAME = 'Thriftverse'
export const RELIEF_RECEIVER_PHONE = '9815438919'

/**
 * Nothing is collected on delivery. The donor already gave the goods; NCM's
 * delivery charge is billed to the Thriftverse vendor account instead.
 */
export const RELIEF_COD_CHARGE = '0'

/**
 * Every parcel travels Branch2Branch: the donor hands it over at their nearest
 * NCM counter and we collect it at the hub.
 *
 * Door2Branch (an NCM rider collecting from the donor's door) is deliberately
 * not offered. The database column and the NCM client still understand the
 * value, so it can be reinstated without a migration.
 */
export const RELIEF_DELIVERY_TYPE = 'Branch2Branch' as const

export type ReliefDeliveryType = typeof RELIEF_DELIVERY_TYPE

/** Prefix on the NCM package label so warehouse staff can spot relief parcels. */
export const RELIEF_PACKAGE_PREFIX = 'THRIFTVERSE RELIEF'

/** Written on every NCM order so the branch knows not to collect any money. */
export const RELIEF_NCM_INSTRUCTION =
  'RELIEF DONATION: no cash to collect. Deliver to Thriftverse at the destination branch.'

// ─────────────────────────────────────────────
// What we are collecting
// ─────────────────────────────────────────────

export interface ReliefItem {
  id: string
  label: string
  /** Why this specific thing matters up there. Keeps the ask concrete. */
  reason: string
  priority: 'urgent' | 'needed'
}

export const RELIEF_ITEMS: ReliefItem[] = [
  {
    id: 'blankets',
    label: 'Blankets & warm bedding',
    reason: 'Syabrubesi sits at 1,460 m. Families sleeping under tarpaulin face single-digit nights.',
    priority: 'urgent',
  },
  {
    id: 'raincoats',
    label: 'Raincoats & umbrellas',
    reason: 'The monsoon has not stopped. Rain keeps falling on people who have no roof left.',
    priority: 'urgent',
  },
  {
    id: 'warm-clothes',
    label: 'Warm clothes: jackets, sweaters, thermals',
    reason: 'Most survivors left with what they were wearing. Adult and child sizes both needed.',
    priority: 'urgent',
  },
  {
    id: 'new-clothes',
    label: 'New or nearly-new everyday clothes',
    reason: 'Clean, unworn or lightly worn clothing preserves dignity in a shelter queue.',
    priority: 'urgent',
  },
  {
    id: 'tarpaulin',
    label: 'Tarpaulin & shelter sheets',
    reason: 'The first thing every relief agency on the ground is asking for.',
    priority: 'urgent',
  },
  {
    id: 'children',
    label: "Children's clothing & school items",
    reason: 'Hundreds of the missing and displaced are children. Small sizes run out first.',
    priority: 'needed',
  },
  {
    id: 'hygiene',
    label: 'Hygiene & dignity kits',
    reason: 'Soap, sanitary pads, toothpaste, towels. Sealed and unused only.',
    priority: 'needed',
  },
  {
    id: 'utensils',
    label: 'Kitchen utensils & water containers',
    reason: 'Families cooking in shared shelters have no pots, plates or jerrycans.',
    priority: 'needed',
  },
  {
    id: 'shoes',
    label: 'Shoes, slippers & socks',
    reason: 'People walked out over debris. Dry footwear prevents infection.',
    priority: 'needed',
  },
]

/**
 * The "Other" chip on the donation form. Kept out of RELIEF_ITEMS on purpose:
 * that list is also rendered on the landing page as things we are asking for,
 * and "Other" is not something anyone can go and pack.
 */
export const RELIEF_OTHER_ITEM_ID = 'other'
export const RELIEF_OTHER_MAX_LENGTH = 120

/** Said plainly, because the wrong parcel costs the drive money and time. */
export const RELIEF_NOT_ACCEPTED = [
  'Torn, stained or heavily worn clothing',
  'Opened or expired food, medicine or baby formula',
  'Anything wet, mouldy or unwashed',
  'Cash (we cannot accept money through this page)',
  'Glass, aerosols or anything that leaks',
]

// ─────────────────────────────────────────────
// The disaster, in the numbers we can stand behind
// ─────────────────────────────────────────────

export const RELIEF_FACTS_AS_OF = '28 August 2026'

export const RELIEF_STATS = [
  { value: '389', label: 'confirmed dead in Nepal' },
  { value: '910', label: 'still missing' },
  { value: '466', label: 'injured' },
  { value: '250', label: 'households swept away in a single settlement' },
] as const

export const RELIEF_SOURCES = [
  {
    label: 'ReliefWeb: Rasuwa Flood (26 Aug 2026)',
    url: 'https://reliefweb.int/report/nepal/npl-flood-08-2026-rasuwa-flood-2026-08-26',
  },
  {
    label: 'UN News: Shock and devastation, a day after the Himalayan flood disaster',
    url: 'https://news.un.org/en/story/2026/08/1168213',
  },
  {
    label: 'Save the Children: Nepal flash floods response',
    url: 'https://www.savethechildren.net/donate/nepal-floods',
  },
  {
    label: 'IFRC: Emergency funds released as flash floods leave communities isolated',
    url: 'https://www.ifrc.org/press-release/nepal-ifrc-releases-emergency-funds-flash-floods-leave-communities-isolated',
  },
] as const

// ─────────────────────────────────────────────
// Parcel limits
// ─────────────────────────────────────────────

export const RELIEF_MIN_WEIGHT_KG = 0.5
export const RELIEF_MAX_WEIGHT_KG = 30
