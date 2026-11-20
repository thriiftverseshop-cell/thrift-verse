import { ArrowUpRight } from 'lucide-react';

/**
 * Decorative SVG artwork for the home page hero. Everything here is
 * presentational (aria-hidden) and drawn with the site's palette tokens, so it
 * never depends on product photos.
 */

const STAR = 'M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z';

function Star({
  x,
  y,
  s = 1,
  className = 'fill-surface',
  delay = 0,
}: {
  x: number;
  y: number;
  s?: number;
  className?: string;
  delay?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path
        d={STAR}
        className={`${className} animate-soft-pulse`}
        style={{
          animationDelay: `${delay}s`,
          transformBox: 'fill-box',
          transformOrigin: 'center',
        }}
      />
    </g>
  );
}

/** A round "go" button in a tile's top-right corner: reads as clickable. */
export function TileGo() {
  return (
    <span
      aria-hidden
      className="bg-surface text-primary group-hover:bg-secondary absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full shadow-[0_4px_12px_-4px_rgba(51,37,34,0.35)] transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 sm:top-5 sm:right-5 sm:h-10 sm:w-10"
    >
      <ArrowUpRight
        className="h-[18px] w-[18px] transition-transform duration-300 group-hover:rotate-12"
        strokeWidth={2.2}
      />
    </span>
  );
}

/** Wraps a tile illustration in the tile's free middle band. */
export function TileArt({ children }: { children: React.ReactNode }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute right-5 bottom-[110px] hidden h-[64px] origin-right items-center justify-end transition-transform duration-500 group-hover:scale-105 sm:flex lg:h-[76px]"
    >
      {children}
    </span>
  );
}

const svgProps = {
  viewBox: '0 0 160 90',
  className: 'h-full w-auto overflow-visible',
  fill: 'none',
} as const;

/** Fresh drops: a stack of tilted new-arrival cards. */
export function FreshArt() {
  return (
    <svg {...svgProps}>
      <g className="animate-float-soft">
        <rect
          x="26"
          y="14"
          width="56"
          height="68"
          rx="10"
          transform="rotate(-10 54 48)"
          className="fill-tint-lilac"
        />
        <rect
          x="76"
          y="12"
          width="56"
          height="68"
          rx="10"
          transform="rotate(9 104 46)"
          className="fill-tint-butter"
        />
        <rect
          x="50"
          y="6"
          width="60"
          height="76"
          rx="11"
          className="fill-surface"
        />
        <path
          d="M66 28l9-5c2 4 8 4 10 0l9 5-4 8-5-2v22H75V34l-5 2z"
          className="fill-secondary"
        />
        <rect
          x="63"
          y="64"
          width="34"
          height="5"
          rx="2.5"
          className="fill-primary/15"
        />
      </g>
      <rect
        x="84"
        y="2"
        width="34"
        height="17"
        rx="8.5"
        className="fill-deal"
      />
      <text
        x="101"
        y="14"
        textAnchor="middle"
        className="fill-surface text-[10px] font-extrabold"
        style={{ letterSpacing: '0.06em' }}
      >
        NEW
      </text>
      <Star x={22} y={4} s={0.6} className="fill-secondary" />
      <Star x={132} y={52} s={0.5} className="fill-surface" delay={1} />
    </svg>
  );
}

/** Price drops: a swinging price tag with a percent mark. */
export function DropsArt() {
  return (
    <svg {...svgProps}>
      <circle cx="80" cy="46" r="40" className="fill-surface/60" />
      <g
        className="animate-tilt-slow"
        style={{ transformBox: 'fill-box', transformOrigin: '50% 0%' }}
      >
        <path
          d="M80 4v12"
          className="stroke-primary"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M80 16c-14 0-24 6-24 6v50a8 8 0 0 0 8 8h32a8 8 0 0 0 8-8V22s-10-6-24-6z"
          className="fill-primary"
        />
        <circle cx="80" cy="27" r="4.5" fill="#F4E7C8" />
        <text
          x="80"
          y="62"
          textAnchor="middle"
          className="fill-surface text-[26px] font-extrabold"
        >
          %
        </text>
        <rect
          x="64"
          y="68"
          width="32"
          height="4"
          rx="2"
          className="fill-secondary"
        />
      </g>
      <Star x={26} y={14} s={0.7} className="fill-secondary" />
      <Star x={122} y={30} s={0.55} className="fill-primary/40" delay={0.8} />
      <Star x={118} y={4} s={0.4} className="fill-surface" delay={1.4} />
    </svg>
  );
}

/** Verified stores: a shopfront with a striped awning and a check badge. */
export function StoresArt() {
  return (
    <svg {...svgProps}>
      <rect
        x="40"
        y="34"
        width="80"
        height="52"
        rx="6"
        className="fill-surface"
      />
      <path d="M36 34l8-26h72l8 26z" className="fill-deal/90" />
      {[0, 1, 2, 3, 4].map((i) => (
        <path
          key={i}
          d={`M${44 + i * 15.2} 8h7.6l-1.6 26h-7.6z`}
          className="fill-surface/70"
        />
      ))}
      <path
        d="M36 34a11 11 0 0 0 22 0 11 11 0 0 0 22 0 11 11 0 0 0 22 0 11 11 0 0 0 22 0z"
        className="fill-deal"
      />
      <rect
        x="52"
        y="56"
        width="22"
        height="30"
        rx="3"
        className="fill-tint-sage"
      />
      <rect
        x="84"
        y="54"
        width="26"
        height="18"
        rx="3"
        className="fill-tint-sky"
      />
      <g className="animate-float-soft">
        <circle cx="120" cy="22" r="14" className="fill-surface" />
        <path
          d="M113 22l5 5 9-10"
          className="stroke-deal"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

/** Watch & shop: a phone with a play button and floating hearts. */
export function VideoArt() {
  return (
    <svg {...svgProps}>
      <rect
        x="54"
        y="2"
        width="52"
        height="86"
        rx="10"
        className="fill-surface/15 stroke-surface/50"
        strokeWidth="2"
      />
      <rect
        x="60"
        y="10"
        width="40"
        height="70"
        rx="6"
        className="fill-secondary/70"
      />
      <path d="M72 60c4-12 10-18 16-18l4 18z" className="fill-surface/40" />
      <circle cx="80" cy="42" r="13" className="fill-surface" />
      <path d="M76 35v14l12-7z" className="fill-primary" />
      <g className="animate-float-soft">
        <path
          d="M122 38c-5-7-14 0-8 7l8 7 8-7c6-7-3-14-8-7z"
          className="fill-tint-rose"
        />
      </g>
      <g className="animate-float-slow" style={{ animationDelay: '-3s' }}>
        <path
          d="M34 54c-3-4-8 0-5 4l5 4 5-4c3-4-2-8-5-4z"
          className="fill-secondary"
        />
      </g>
      <Star x={28} y={14} s={0.55} className="fill-surface" />
    </svg>
  );
}

/** Hero panel: a hanger with a tee and a swinging sale tag. */
export function HeroArt() {
  return (
    <svg
      viewBox="0 0 190 250"
      aria-hidden
      className="h-full w-full overflow-visible"
      fill="none"
    >
      <circle cx="96" cy="128" r="86" className="fill-surface/45" />
      <g className="animate-float-soft">
        <path
          d="M95 46c0-7 9-7 9-15a9 9 0 1 0-18 0"
          className="stroke-primary"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M95 46L30 84h130z"
          className="stroke-primary"
          strokeWidth="3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <path
          d="M58 88l22-7c4 12 26 12 30 0l22 7 22 32-24 11-6-12v92H66v-92l-6 12-24-11z"
          className="fill-secondary"
        />
        <path
          d="M80 81c4 12 26 12 30 0"
          className="stroke-primary/40"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M76 142h38M76 156h38"
          className="stroke-surface/60"
          strokeWidth="2"
          strokeDasharray="4 5"
          strokeLinecap="round"
        />
        <circle cx="95" cy="190" r="9" className="fill-surface/70" />
      </g>
      <g
        className="animate-tilt-slow"
        style={{ transformBox: 'fill-box', transformOrigin: '50% 0%' }}
      >
        <path
          d="M150 126v22"
          className="stroke-primary"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M150 148c-11 0-19 5-19 5v38a7 7 0 0 0 7 7h24a7 7 0 0 0 7-7v-38s-8-5-19-5z"
          className="fill-primary"
        />
        <circle cx="150" cy="159" r="4" fill="#F3D9CF" />
        <text
          x="150"
          y="187"
          textAnchor="middle"
          className="fill-surface text-[17px] font-extrabold"
        >
          -40%
        </text>
        <rect
          x="139"
          y="193"
          width="22"
          height="3"
          rx="1.5"
          className="fill-secondary"
        />
      </g>
      <Star x={14} y={52} s={1.2} className="fill-secondary" />
      <Star x={158} y={36} s={0.9} className="fill-surface" delay={1} />
      <Star x={28} y={196} s={0.8} className="fill-surface" delay={1.8} />
      <Star x={166} y={92} s={0.55} className="fill-secondary" delay={0.6} />
    </svg>
  );
}

/** A stack of `count` gold coins: a taller stack for a bigger budget. */
export function CoinStack({ count }: { count: number }) {
  const coins = Array.from({ length: Math.min(Math.max(count, 1), 5) });
  return (
    <svg viewBox="0 0 56 56" aria-hidden className="h-12 w-12 overflow-visible sm:h-16 sm:w-16" fill="none">
      {coins.map((_, i) => {
        const y = 44 - i * 9;
        return (
          <g key={i}>
            <path d={`M8 ${y}v6a20 7 0 0 0 40 0v-6z`} fill="#A96F31" />
            <ellipse cx="28" cy={y} rx="20" ry="7" className="fill-secondary" />
            <ellipse cx="28" cy={y} rx="12" ry="3.8" fill="#E2B27A" opacity="0.7" />
          </g>
        );
      })}
      {count >= 4 && <Star x={40} y={0} s={0.7} className="fill-surface" />}
    </svg>
  );
}
