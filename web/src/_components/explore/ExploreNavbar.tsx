import Header from '@/_components/common/Header';

/**
 * The marketplace and its SEO landing pages share the site header. Sticky
 * rather than fixed: these pages lay out from the top of the flow instead of
 * padding for an overlaid bar.
 */
export default function ExploreNavbar({
  seamless,
  appNav,
  hidden,
}: {
  seamless?: boolean;
  appNav?: boolean;
  /** Slid out of view; see Header. */
  hidden?: boolean;
}) {
  return <Header position="sticky" seamless={seamless} appNav={appNav} hidden={hidden} />;
}
