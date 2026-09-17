const DAY = 24 * 60 * 60 * 1000;

/**
 * "today", "yesterday", "3 days ago", "2 weeks ago", "5 months ago" — for
 * listing dates on cards. Future or unreadable dates read as "today".
 */
export function daysAgoLabel(iso: string, now: number = Date.now()): string {
  const time = new Date(iso).getTime();
  const days = Number.isNaN(time) ? 0 : Math.max(0, Math.floor((now - time) / DAY));

  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
  if (days < 730) return `${Math.floor(days / 30)} months ago`;
  return `${Math.floor(days / 365)} years ago`;
}
