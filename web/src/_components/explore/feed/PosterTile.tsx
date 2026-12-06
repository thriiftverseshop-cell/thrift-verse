import FadeImage from '@/_components/common/FadeImage';
import { PosterComingSoonTag, PosterImageLink } from '@/_components/posters/PosterImageLink';
import type { Poster } from '@/lib/posters';

/** Expected height in card widths (a 4:5 tile), for the pin-board's balancing. */
export const POSTER_TILE_HEIGHT = 1.25;

/** An admin web_feed poster (migration 070) scattered through the /shop feed. */
export default function PosterTile({ poster }: { poster: Poster }) {
  return (
    <PosterImageLink
      poster={poster}
      className="group bg-tint-sand relative block aspect-[4/5] overflow-hidden rounded-2xl"
    >
      <FadeImage
        src={poster.imageUrl}
        alt=""
        className="object-cover group-hover:opacity-90"
        sizes="(max-width: 640px) 50vw, 240px"
      />
      {poster.comingSoon && <PosterComingSoonTag className="top-2 left-2 sm:top-3 sm:left-3" />}
    </PosterImageLink>
  );
}
