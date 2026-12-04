// Card layout shared by the client marketplace and the server landing pages.
// Plain module on purpose: a server component cannot call a function exported
// from a 'use client' file.

// Pin-board photo shapes and the tint behind each photo while it loads. Picked
// from the product id so a product keeps its shape across renders and visits.
const PIN_RATIOS = [3 / 4, 2 / 3, 4 / 5, 1, 3 / 4, 5 / 6, 2 / 3, 4 / 5];
const PIN_TINTS = [
  'bg-tint-peach',
  'bg-tint-sky',
  'bg-tint-lilac',
  'bg-tint-sage',
  'bg-tint-butter',
  'bg-tint-rose',
  'bg-tint-slate',
  'bg-tint-sand',
];

function idHash(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(hash);
}

export const pinTint = (id: string) => PIN_TINTS[idHash(id) % PIN_TINTS.length];
export const pinRatio = (id: string) =>
  PIN_RATIOS[(idHash(id) >> 3) % PIN_RATIOS.length];

/** A pin's expected height in card widths: the photo plus its two text lines. */
export const pinHeight = (id: string) => 1 / pinRatio(id) + 0.22;

/** Store cards: one column on a phone, two on a tablet, 340px+ columns from lg. */
export const STORE_GRID =
  'grid grid-cols-1 gap-8 sm:grid-cols-2 sm:gap-x-6 sm:gap-y-9 lg:grid-cols-[repeat(auto-fill,minmax(340px,1fr))] lg:gap-x-7 lg:gap-y-10';
