import { NextResponse, type NextRequest } from 'next/server';

/** The one line to edit when the printed codes need to point somewhere else. */
const DESTINATION = '/home';

/**
 * Landing target for printed QR codes.
 *
 * A printed code is immutable, so the destination has to stay changeable
 * server-side - that indirection is the entire reason the codes point here
 * rather than straight at DESTINATION.
 *
 * A route handler rather than a page calling redirect(): the root layout always
 * streams, so a page-level redirect is committed too late to be a real one and
 * Next falls back to `<meta http-equiv="refresh">` on a 200 - verified against a
 * production build, and the same failure documented on the root route for the
 * old /explore redirect. Scanners that resolve the URL without rendering HTML
 * never follow that.
 *
 * 307, not 308: a permanent redirect is cached indefinitely by browsers and
 * scanner apps, which would make already-printed codes impossible to repoint -
 * and repointing them is the whole purpose of this route. The query string
 * rides along so per-poster tags (?utm_source=...) still reach GA4.
 */
export function GET(request: NextRequest) {
  const destination = new URL(
    `${DESTINATION}${request.nextUrl.search}`,
    request.url
  );

  return NextResponse.redirect(destination, 307);
}
