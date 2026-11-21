/**
 * Whether the site shows its "Ask Thrift Buddy" entry points: the header's
 * search-bar button and menu link, and the homepage's hero button, floating
 * pill and FAQ line.
 *
 * Hidden since 2026-11-20: the assistant isn't working well enough yet. The
 * /thrift-buddy page and its API still exist for direct links (robots.txt
 * keeps them out of search). Set FORCED_OFF to false to bring the buttons
 * back; NEXT_PUBLIC_ENABLE_THRIFT_BUDDY still has to be 'true' as well.
 */
const FORCED_OFF = true;

export const SHOW_THRIFT_BUDDY =
  !FORCED_OFF && process.env.NEXT_PUBLIC_ENABLE_THRIFT_BUDDY === 'true';
