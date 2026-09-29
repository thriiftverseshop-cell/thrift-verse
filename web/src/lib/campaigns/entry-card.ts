/**
 * Renders the downloadable Lucky Lakh entry card as a PNG, entirely in the
 * browser with the Canvas 2D API - no screenshot library, no server round trip.
 * A 4:5 portrait image saves cleanly to a phone gallery and survives being
 * forwarded on WhatsApp, which is where entrants will actually keep it.
 */

import {
  DT_ACTIVITY_LABELS,
  DT_CAMPAIGN,
  type DtEntrySummary,
} from '@/lib/campaigns/discover-thriftverse';

const WIDTH = 1080;
const HEIGHT = 1350;
const PAD = 72;

const INK = '#0b0906';
const INK_2 = '#16110b';
const GOLD = '#d4a373';
const GOLD_LIGHT = '#f5e5c8';
const GOLD_DEEP = '#cb997e';
const CHAMPAGNE = '#e8d5b7';
const LINE = 'rgba(212, 163, 115, 0.42)';
const MUTED = 'rgba(232, 213, 183, 0.55)';

interface CardFonts {
  /** CSS font-family list for headings, read from the live page. */
  heading: string;
  /** CSS font-family list for body copy. */
  body: string;
}

/** +9779812345678 -> +977 981-234-5678, so the number reads at a glance. */
function formatPhone(phone: string): string {
  const match = phone.match(/^\+977(\d{3})(\d{3})(\d{4})$/);
  return match ? `+977 ${match[1]}-${match[2]}-${match[3]}` : phone;
}

function formatDate(ms: number): string {
  return new Date(ms).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/** Letter spacing is recent in canvas; skip it where unsupported. */
function setTracking(ctx: CanvasRenderingContext2D, px: number) {
  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${px}px`;
  }
}

/** Shrinks a font until the text fits, so long names never run off the card. */
function fitFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  build: (size: number) => string,
  start: number,
  min: number
) {
  let size = start;
  ctx.font = build(size);
  while (size > min && ctx.measureText(text).width > maxWidth) {
    size -= 2;
    ctx.font = build(size);
  }
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCard(ctx: CanvasRenderingContext2D, entry: DtEntrySummary, fonts: CardFonts) {
  const cx = WIDTH / 2;
  const inner = WIDTH - PAD * 2;

  // Background: ink with a soft gold glow at the top, echoing the page aura.
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const glow = ctx.createRadialGradient(cx, 160, 0, cx, 160, 760);
  glow.addColorStop(0, 'rgba(212, 163, 115, 0.22)');
  glow.addColorStop(1, 'rgba(212, 163, 115, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Frame
  roundedRect(ctx, 32, 32, WIDTH - 64, HEIGHT - 64, 40);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // Eyebrow
  ctx.fillStyle = GOLD;
  ctx.font = `600 26px ${fonts.body}`;
  setTracking(ctx, 7);
  ctx.fillText('DISCOVER THRIFTVERSE PRESENTS', cx, 150);
  setTracking(ctx, 0);

  // Campaign name, in the same gold gradient as the page heading
  const nameGradient = ctx.createLinearGradient(PAD, 0, WIDTH - PAD, 0);
  nameGradient.addColorStop(0, GOLD);
  nameGradient.addColorStop(0.48, GOLD_LIGHT);
  nameGradient.addColorStop(1, GOLD_DEEP);
  ctx.fillStyle = nameGradient;
  fitFont(ctx, DT_CAMPAIGN.name, inner, (s) => `700 ${s}px ${fonts.heading}`, 150, 80);
  ctx.fillText(DT_CAMPAIGN.name, cx, 300);

  ctx.fillStyle = MUTED;
  ctx.font = `400 30px ${fonts.body}`;
  ctx.fillText('Official entry card', cx, 360);

  // Code box
  const boxY = 420;
  const boxH = 250;
  roundedRect(ctx, PAD, boxY, inner, boxH, 28);
  ctx.fillStyle = 'rgba(212, 163, 115, 0.08)';
  ctx.fill();
  ctx.setLineDash([12, 10]);
  ctx.strokeStyle = LINE;
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = GOLD;
  ctx.font = `600 24px ${fonts.body}`;
  setTracking(ctx, 6);
  ctx.fillText('PARTICIPATION CODE', cx, boxY + 70);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 120px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  setTracking(ctx, 18);
  ctx.fillText(entry.code, cx + 9, boxY + 195);
  setTracking(ctx, 0);

  // Details
  const rows: [string, string][] = [
    ['Name', entry.fullName],
    ['WhatsApp', formatPhone(entry.whatsappPhone)],
    ['Activity', DT_ACTIVITY_LABELS[entry.activity]],
    ['Entered on', formatDate(entry.submittedAt)],
  ];
  const rowTop = 740;
  const rowH = 88;
  rows.forEach(([label, value], i) => {
    const y = rowTop + i * rowH;
    ctx.textAlign = 'left';
    ctx.fillStyle = MUTED;
    ctx.font = `400 30px ${fonts.body}`;
    ctx.fillText(label, PAD + 8, y + 50);

    ctx.textAlign = 'right';
    ctx.fillStyle = CHAMPAGNE;
    fitFont(ctx, value, inner - 260, (s) => `600 ${s}px ${fonts.body}`, 34, 20);
    ctx.fillText(value, WIDTH - PAD - 8, y + 50);

    if (i < rows.length - 1) {
      ctx.fillStyle = 'rgba(232, 213, 183, 0.12)';
      ctx.fillRect(PAD, y + rowH - 1, inner, 1);
    }
  });

  // Footer
  ctx.textAlign = 'center';
  const footerY = rowTop + rows.length * rowH + 60;
  ctx.fillStyle = GOLD;
  ctx.font = `600 30px ${fonts.body}`;
  ctx.fillText(`${DT_CAMPAIGN.entryDeadlineLabel}  ·  ${DT_CAMPAIGN.prizeHeadline}`, cx, footerY);

  ctx.fillStyle = MUTED;
  ctx.font = `400 26px ${fonts.body}`;
  ctx.fillText('Winners and next steps are announced on our WhatsApp channel:', cx, footerY + 52);
  ctx.fillStyle = CHAMPAGNE;
  fitFont(
    ctx,
    DT_CAMPAIGN.whatsappChannelUrl,
    inner,
    (s) => `600 ${s}px ${fonts.body}`,
    26,
    18
  );
  ctx.fillText(DT_CAMPAIGN.whatsappChannelUrl, cx, footerY + 92);

  // Brand strip
  ctx.fillStyle = INK_2;
  ctx.fillRect(34, HEIGHT - 120, WIDTH - 68, 1);
  ctx.fillStyle = GOLD;
  ctx.font = `700 30px ${fonts.heading}`;
  ctx.fillText('thriftverse.shop', cx, HEIGHT - 72);
}

/** Draws the card and hands the browser a PNG download. */
export async function downloadEntryCard(entry: DtEntrySummary, fonts: CardFonts) {
  // Canvas silently falls back to a default face if a web font is not loaded yet.
  await document.fonts?.ready;

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not supported in this browser.');

  drawCard(ctx, entry, fonts);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Could not create the image.');

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `lucky-lakh-entry-${entry.code}.png`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoked on the next tick: some browsers start the download asynchronously.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
