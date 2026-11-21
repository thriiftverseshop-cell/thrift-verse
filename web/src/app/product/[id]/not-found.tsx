import NotFoundView from '@/_components/common/NotFoundView';

/**
 * A product link that no longer resolves: usually a piece that sold or was
 * taken down. Same screen as the site-wide 404, whose copy covers this case.
 */
export default function ProductNotFound() {
  return <NotFoundView />;
}
