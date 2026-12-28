import { formatNpr } from '@/lib/buyer-requests'
import type { PublicBuyerRequest } from '@/lib/buyer-requests-board'

/** How the board and a request's own page word the same facts. */

export function budgetText(r: PublicBuyerRequest) {
  if (!r.budgetMax) return r.openToOffers ? 'Open to offers' : ''
  const range = r.budgetMin ? `${formatNpr(r.budgetMin)} – ${formatNpr(r.budgetMax)}` : `Up to ${formatNpr(r.budgetMax)}`
  return r.openToOffers ? `${range} · open to offers` : range
}

export function postedText(days: number) {
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  return `${days} days ago`
}

export function daysLeftText(days: number) {
  return days === 1 ? 'Ends soon' : `${days} days left`
}

export function offersText(count: number) {
  return count === 0 ? 'No offers yet. Be the first' : `${count} ${count === 1 ? 'offer' : 'offers'} so far`
}

// Soft tints, picked from the name so a buyer keeps the same colour on every visit.
const AVATAR_COLORS = ['#F6D9C8', '#D8E6D3', '#D6E0F0', '#EFDDF0', '#F5EBC4', '#CFE8E4']
export function avatarColor(name: string): string {
  let hash = 0
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return AVATAR_COLORS[hash % AVATAR_COLORS.length]
}
