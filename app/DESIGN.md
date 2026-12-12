# NutriScan — Premium Wellness design system

This document records the design direction that is **implemented** in the app. It replaces the earlier
"Label Press" proposal, which was rejected.

## Direction

Premium Wellness: a warm, elegant food-tech product. Deep forest green, clean neutral white, refined greys
and a single controlled citrus accent. Generous rounded surfaces, soft layered depth, editorial
typography, and a score visualisation that carries the product's core promise.

Rejected on purpose: flat/printed-label layouts, spreadsheet density, generic dashboard grammar,
repeated same-weight cards, decorative clutter.

## Tokens

Source of truth: `lib/design/tokens.ts`. Every colour, radius, shadow, type step and spacing role
comes from there; `components/ui/*` is the only place that reads them.

| Token | Light | Dark | Use |
|---|---|---|---|
| `paper` | `#F7F9F8` | `#0E1613` | page background (clean neutral white) |
| `card` | `#FFFFFF` | `#16211D` | raised surfaces |
| `surfaceAlt` | `#EFF3F1` | `#1C2A24` | tracks, insets |
| `ink` | `#16241E` | `#EDF2EE` | primary text (14.7:1 / 16.2:1) |
| `muted` | `#5E6E64` | `#A3B3AA` | secondary text (5.1:1 / 8.4:1) |
| `green` | `#14563D` | `#7FD9AF` | brand + primary action |
| `greenSoft` | `#E4EFE7` | `#1B342B` | tinted surfaces |
| `accent` | `#C4E86A` | `#C7EE8B` | citrus highlight, scan beam, score halo |
| `amber` / `clay` | `#D9A05B` / `#C4654F` | `#E7B877` / `#E58A74` | caution / avoid |
| `hero*` | — | — | text and controls on the forest gradient |

Type: `micro 11`, `caption 12`, `bodySm 13`, `body 15`, `bodyLg 16`, `titleSm 17`, `title 20`,
`titleLg 24`, `display 28`, `hero 32`. Fraunces for English display, Noto Sans Bengali for all body
copy and for Bangla display (one step bolder).

Radii: `xs 6 · sm 8 · md 12 · lg 16 · xl 20 · xxl 26 · pill 999`.
Shadows: `subtle · card · raised · floating · green`, each with a hairline border underneath so
surfaces survive on platforms without elevation.

## Components

`components/nutriscan-ui.tsx` remains the single public import path; it re-exports:

- **base** — `AppText`, `Screen`, `Card` (5 variants), `Pill`, `IconTile`, `StatTile`, `Divider`,
  `GradientPanel`, `Glow`, theme hooks.
- **header** — `PageHeader` (now renders `subtitle`), `SectionHeading` (accent bar + action chip).
- **controls** — `PrimaryButton`, `SecondaryButton`, `GhostButton`, `ListRow`, `ProductRow`,
  `ChipSelect`, `TabSwitcher`, `ToggleCard`, `EmptyState`, `ScoreChip`, `PremiumBadge`, `DemoNotice`.
- **score** — `ScoreRing` (SVG gradient arc, band-coloured, tabular figures), `Meter`, `FactorRow`.
- **inputs** — `Field`, `Skeleton`, `BottomAction`, `Sheet`.

## Screens

Redesigned directly: Home, Discover, Product detail, Profile, More, History, Settings, Support,
Scan (viewfinder chrome), Onboarding (score hero), tab bar (rounded bar + gradient scan FAB), app
shell (gradient boot state, appearance bridge).

Every other route renders through the new kit, so palette, cards, buttons, headings, chips, rings and
dark mode apply everywhere without screen-local colour.

## Appearance

`appearance` in `NutriScanProvider` is the single source of truth. `AppearanceSync` in
`app/_layout.tsx` pushes it to React Native and to the document (`data-theme`, `color-scheme`), so
native chrome, web scrollbars and the app agree.

## Remaining work

See the final implementation report: a few lower-traffic account screens still use older inline type
sizes, and Compare/Contribute need a dedicated layout pass on top of the shared kit.
