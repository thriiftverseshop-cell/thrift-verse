'use client';

import FadeImage from '@/_components/common/FadeImage';
import { BookOpen, Gem, Shirt, type LucideIcon } from 'lucide-react';

export interface HeroStore {
  id: string;
  name: string;
  avatar?: string | null;
  cover?: string;
}

// Three tilted photo cards, fanned like prints on a table. The middle one sits on top;
// `pill` keeps each side card's name clear of the middle card laid over its inner edge.
const SLOTS = [
  { frame: 'left-0 top-7 h-[188px] w-[148px] -rotate-[7deg]', pill: 'left-2 right-5', tint: 'bg-tint-peach', Icon: Shirt },
  { frame: 'left-[138px] top-0 z-10 h-[208px] w-[164px] rotate-[2deg]', pill: 'left-2 right-2', tint: 'bg-tint-lilac', Icon: Gem },
  { frame: 'right-0 top-9 h-[184px] w-[144px] rotate-[8deg]', pill: 'left-5 right-2', tint: 'bg-tint-sky', Icon: BookOpen },
] satisfies { frame: string; pill: string; tint: string; Icon: LucideIcon }[];

const initialsOf = (name: string) =>
  name
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();

/**
 * The right side of the Stores hero: a photo from each of the top stores,
 * with the store's avatar and name, so the panel shows real sellers. Empty
 * slots (a new marketplace with few photos) fall back to a tint and an icon.
 * Desktop only; smaller screens keep the hero short.
 */
export default function StoresHeroArt({ stores }: { stores: HeroStore[] }) {
  return (
    <div aria-hidden className="relative hidden h-[232px] w-[440px] shrink-0 lg:block">
      {SLOTS.map(({ frame, pill, tint, Icon }, i) => {
        const store = stores[i];
        return (
          <div
            key={frame}
            className={`border-surface absolute overflow-hidden rounded-[22px] border-4 shadow-[0_18px_40px_-18px_rgba(51,37,34,0.5)] ${tint} ${frame}`}
          >
            {store?.cover ? (
              <FadeImage src={store.cover} alt="" className="object-cover" sizes="170px" />
            ) : (
              <span className="text-primary/35 flex h-full items-center justify-center">
                <Icon className="h-10 w-10" strokeWidth={1.5} />
              </span>
            )}
            {store && (
              <span className={`bg-surface/95 absolute bottom-2 flex items-center gap-1.5 rounded-full p-1 pr-2.5 shadow-sm ${pill}`}>
                <span className="bg-tint-sand relative flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full text-[9px] font-extrabold text-[#A8693A]">
                  {store.avatar ? (
                    <FadeImage src={store.avatar} alt="" className="object-cover" sizes="24px" />
                  ) : (
                    initialsOf(store.name)
                  )}
                </span>
                <span className="text-primary truncate text-[11px] font-bold">{store.name}</span>
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
