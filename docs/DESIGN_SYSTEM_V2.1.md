# Thriftverse Design System v2.1

Status: **foundation approved, pending client review.**
Style guide artifact: https://claude.ai/code/artifact/dd2c4891-3ae4-4497-b493-20be75d995c7

## Direction

White-dominant, modern-clean. Keeps thrift warmth, but v2.1 pushes modern contrast:
near-black ink, crisp white ground, saturated amber accent.
Roughly **72% white · 18% canvas · 7% ink · 3% amber**. Product photos carry the color.

**Depth comes from 1px borders and spacing, not shadows.**
The STORE side inverts the ground: canvas screens, white cards.

## Where the tokens live

**One file: `constants/tokens.js`.** It is the only file in the repo that contains a
hex code, an `rgba()`, or a font-family name. Everything else derives from it:

```
constants/tokens.js          <-- edit this, and only this
        |
        +--> tailwind.config.js   every `className` utility
        +--> constants/theme.ts   typed re-exports (compat layer)
        +--> global.css           web CSS vars  (npm run tokens:css)
        +--> every screen/component  import { colors, fonts, alpha }
```

Change `colors.ink` there and it moves `text-ink`, the legacy `bg-brand-espresso`
alias, `border-primary`, every derived `rgba()` shadow and scrim, the web CSS vars,
and all ~1,700 former literals across the app — in one edit.

### How to use it

```tsx
// className — token utilities, generated from tokens.js
<View className="bg-canvas border border-line rounded-card">
  <Text className="text-ink font-sans-bold">…</Text>
</View>

// props that need a raw value
import { colors, alpha, fonts } from "@/constants/tokens";
<Icon color={colors.inkSoft} />
<View style={{ backgroundColor: alpha(colors.ink, 0.06) }} />
```

Never write a literal. `alpha(colors.ink, 0.06)` instead of `"rgba(35,28,28,0.06)"`,
so transparency follows the token too. Modal backdrops use `bg-ink/50` — an ink-derived
class, not `bg-black/N`.

### Typography and className

NativeWind ranks the inline `style` prop **above** every className rule
(`inlineSpecificity[Inline] = 1` vs `0`). `Typography` therefore drops its variation's
`fontFamily` whenever the caller's className sets a font, so `<Typography
variation="body" className="font-sans-bold">` renders bold as written (~137 call sites
rely on this).

Known limitation, pre-dating v2.1: `fontSize` and `lineHeight` are still owned by the
variation, so a `text-2xl` or `leading-6` class on a `<Typography>` is ignored
(25 and 62 call sites). Set those via the `style` prop, or add a variation.

**An ESLint rule enforces this** (`eslint.config.js`): a hex code, an `rgba()`, a
`PlusJakartaSans_*` string or a `bg-[#…]` class anywhere under `app/`, `components/`,
`lib/` or `hooks/` is flagged with the token to use instead.

`global.css` is **generated** — do not edit it. Run `npm run tokens:css` after changing
a color.

## Color

```
surface     #FFFFFF   bg-surface     cards, sheets, the dominant ground
canvas      #FAF9F7   bg-canvas      app background, STORE-side screens
tan-wash    #F8EEDD   bg-tanwash     warm promo wash

ink         #231C1C   text-ink       primary text + primary buttons (16.7:1)
ink-soft    #6E6462   text-ink-soft  secondary text
ink-faint   #9A908D   text-ink-faint tertiary text, placeholders

line        #ECE7E2   border-line        default hairline
line-strong #DCD5CE   border-line-strong emphasized hairline

amber       #C98F4E   bg-brand-amber FILLS ONLY — fails text contrast
caramel     #96602A   text-caramel   text-safe accent, links
gold        #FCD34D   bg-gold        thrift coins (always ink on top)
esewa       #4CA32E   bg-esewa       third-party moment only
```

### Status is a ramp, not a pair

Each status (`success` `error` `warning` `info` `refund`) has six steps. Using the
wrong one is how contrast bugs get in, so pick by role:

| Step | Use for |
|---|---|
| `xSurface` | palest — a banner or card ground |
| `xFill` | tinted — a chip/badge ground, on a surface |
| `xBorder` | the hairline that outlines either |
| `x` | the saturated hue — icons and bars, **not** text on a light tint |
| `xText` | text on `xFill` / `xSurface` (>= 4.5:1) |
| `xDeep` | text one step stronger, for small or secondary labels |

**A background and its border must never be the same token.** The v2.1 sweep
originally collapsed `#FFFBEB`/`#FEFCE8`/`#FEF9C3`/`#FFF7ED` all onto `warningFill`,
which erased four card outlines and made an unread-notification badge invisible
against its own row. That is what the ramp prevents.

Likewise `chart.*` hues are for data visualisation only — never for status or brand
meaning. `line` / `lineStrong` are hairlines, never text (~1.4:1 on white).

**Retired — do not reintroduce:** `#E5E1DA` `#C7BFB3` `#D9D9D9` `#3B2F2F` `#3B3030` `#D4A373`

Elevation, used sparingly: L1 `0 4px 20px rgba(35,28,28,.06)` · L2 `0 8px 30px rgba(35,28,28,.10)`

> `amber` is namespaced as `brand-amber` rather than `amber` so Tailwind's
> `amber-50…950` scale stays available to status chips.

## Typography — Plus Jakarta Sans only (400–800)

Weight is carried by **`fontFamily`**, never `fontWeight`: the app loads one file per
weight, so a numeric weight would be synthesized or dropped on native.

| Variation | Size / weight | Notes |
|---|---|---|
| `display` | 34 / 800 | 34 measured off the approved mock; spec draft said 32 |
| `h1` | 24 / 700 | |
| `h2` | 20 / 700 | |
| `h3` | 17 / 600 | |
| `h4` `h5` | 16 / 15 / 600 | bridge steps, no spec equivalent |
| `body` | 15 / 1.55 | |
| `body-sm` | 13 / 500 | |
| `caption` `body-xs` | 12 / 500 | |
| `button-lg` | 17 / 700 | hero/large buttons — measured off the mock |
| `label` | 13 / 600 | **form-field label** |
| `overline` | 11 / 700 caps | the spec's "Label" — section eyebrows |
| `price` | /800 tabular ink | prices + dashboard numbers |

> The spec's 11/700 caps style is `overline`, not `label`: 150+ call sites already
> use `label` as a form-field style, so renaming it would have been a silent regression.

## Spacing, radius, control sizes

8pt grid · gutter 18–20 · section gap 32.

Pills for controls, soft corners for content:
buttons/inputs/search/chips `rounded-full` · images `rounded-img` (16) ·
cards + textareas `rounded-card` (18) · PDP gallery `rounded-gallery` (20) ·
sheets `rounded-t-sheet` (28) · avatars 50%.

Control heights (`controlHeights` in `constants/tokens.js`):
hero/docked 60 · primary 58 · secondary 54 · inputs 50 (own `input` step — form fields do not ride button changes) · dense 42 (OTP) · small 44 ·
add bar 38 · chips 32 · qty stepper 30 · category circles 60 · icon buttons 48 · tab items 54.

## Sizing on device — use the auth flow's scale

The flow mocks are drawn on a **320pt-wide phone**; a real iPhone is ~393pt. Copying
mock pixels straight into the app makes everything ~20% too small (the first cut of the
closet Home did exactly that: 10–12px labels, 42px tabs). The **auth flow** is the
approved on-device reference, so every new screen follows its scale:

1. **Never copy a mock font size.** Pick the `Typography` variation for the role below
   and change only the weight (`fontFamily`) or colour — not `fontSize`/`lineHeight`.
2. **Other mock dimensions × ~1.2, snapped to a token** (`controlHeights`, `iconSizes`,
   `radius`, `spacing`).

| Role | Variation (size/line) | Auth example |
|---|---|---|
| Screen title | `display` 32/38 (onboarding) · `h1` 24/30 | Sign in title |
| Section / card title | `h3` 17/24 – `h2` 20/26 | Welcome subtitle 20 |
| Body copy, subtitles | `body` 18/28 | Most common auth text |
| Secondary text, links, prices-in-lists | `body-sm` 15/21 · `price` 15/20 | Footer print, `<Link>` |
| Field label, input text | `h4` 16/22 | Input label, typed text 16 |
| Button label | `button-lg` 16/24 · `button` 15/20 | Hero CTA |
| Small label, chip text | `label` 13/18 | Seller-type card title |
| Helper, meta, captions | `caption` 12/16 — **smallest body text** | Field errors |
| Caps eyebrow / badge | `overline` 11/14 — decoration only | "OR" divider |

| Thing | Size |
|---|---|
| Controls | hero button 60 · input / search 50 · tab item 54 (72pt bar) · icon button 48 · chip 32 |
| Icons (`iconSizes`) | 20 default (inputs, buttons, headers) · 24 emphasis (tabs, card icons) · 16 inline |
| Screen padding | `spacing.gutter` 18 app screens · `spacing.hero` 30 onboarding/auth |
| Section rhythm | 24 above a section title · 12–16 title → content · 12 between cards |

**Pressable + NativeWind:** NativeWind re-wraps `Pressable` and drops a
`style={({ pressed }) => …}` function — the component renders with no styling. Put
layout on a static `style`, or render an inner `View` from the children function:
`<Pressable>{({ pressed }) => <View style={[s.box, pressed && s.pressed]} />}</Pressable>`.

## Iconography

Lucide rounded line, 1.8 rest / 2–2.2 active. Verified = amber circle + white check.
Orders icon = shopping bag (client-revised from package). No big decorative icon tiles.

## Migration status

Order from the spec: 1 espressos → ink · 2 body bg · 3 beige → borders · 4 Jakarta ·
5 warm greys · 6 amber accents / ink buttons / caramel links.

**Done (steps 1–6, foundation + primitives + centralisation):**

- **`constants/tokens.js` created as the single source of truth**, and every literal
  color / font in the app replaced with a token reference: 1,235 strings, 452 JSX
  attributes, 367 `rgba()` → `alpha(token, …)`, 69 arbitrary classes, 19 font names,
  across 312 files. Verified: zero literals remain outside the token file.
- `tailwind.config.js`, `constants/theme.ts` and `global.css` now derive from it and
  contain no values of their own. Legacy `brand-*` / `ui-*` / `semantic-*` names kept
  as **aliases pointing at v2.1 tokens**, so untouched screens moved over automatically.
- Plus Jakarta Sans replaces Folito + Nunito Sans (`app/_layout.tsx`).
  The `Folito-*.ttf` files in `assets/fonts/` are now unreferenced.
- Codebase sweep across 303 files: retired brand hexes → v2.1, cool greys → warm greys,
  duplicate status colors folded into the single status token, `#000` → ink.
- Primitives retuned: `Button` (hero 48 / large 46 / compact 44 / small 36, pill, ink
  fill, no shadow), `Input` + `Select` (46, pill), `SearchInput` (46, canvas + hairline),
  `TextareaInput` (r18), `OTPInput` (42), `BottomSheet` (r24 top), `Card` (r18, outlined
  by default), `Typography` (v2.1 ramp), `Link` (caramel), chips (pill),
  `FloatingTabBar` (inactive icons → ink-soft).

**Not done — screen-level work, queued:**

- Flow 00 Welcome + Auth · 00B Store Onboarding · 01 Bottom Tabs · 02 Store Dashboard
- Flow 03 Checkout kit (PDP → 3 steps → eSewa wait → receipt)
- Queue: 04 quick listing + reel creation · 05 public storefront · 06 reels player
- The nav is still **5 tabs** (home / orders / add / earnings / profile); the spec calls
  for 4. That is an IA decision, not a token change.
- `Button.noShadow` is now a no-op, kept only so call sites don't break.
- **`email-templates/` and `web/` are separate npm projects** and were NOT migrated.
  `email-templates/` still renders transactional email in v1 branding (14x retired
  espresso `#3B2F2F`, 9x retired off-white `#FAF7F2`); its dependencies are not
  installed, so any change there is unverifiable until `npm install` is run in it.
  `web/` is a standalone Next.js app with ~440 literals, zero imports from the Expo
  app, and its own lint config.

## Flow artifacts

- 00 Welcome + Auth — https://claude.ai/code/artifact/03efbf8b-7ed2-4b68-8b7c-bbd99ac34286
- 00B Store Onboarding — https://claude.ai/code/artifact/38ed1b90-9a38-471c-a5ec-4bc85c4e03db
- 01 Bottom Tab Screens — https://claude.ai/code/artifact/5d97630f-cbe2-4192-835b-37d92da35998
- 02 Store Dashboard — https://claude.ai/code/artifact/c99350cb-ba21-4de8-a99f-f57ca6d0e53f
- 03 Checkout — https://claude.ai/code/artifact/e881c0a5-6ab6-4796-be47-3c2b159a2c6f
