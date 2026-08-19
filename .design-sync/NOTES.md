# design-sync notes — @digital-go-jp/design-system-example-components-react

Repo: fork of digital-go-jp/design-system-example-components-react (v2.7.0, MIT).
Shape: storybook (`.storybook/` at repo root). Tailwind + @digital-go-jp/design-tokens.
Claude Design project: デジタル庁デザインシステム (853f288a-6460-4d30-bb38-d4397bde2cc3).

## Setup facts

- Node >= 22 (`engines`), npm lockfile → `npm ci`.
- `npm run build` (`tsc && vite build`) → `dist/index.es.js` is the converter `--entry`.
- Reference storybook: `npx storybook build -c .storybook -o "$(git rev-parse --show-toplevel)/.design-sync/sb-reference"`.
  Storybook compiles from `src/`, NOT from `dist/` — a `dist` rebuild alone never staleness-affects the reference.
- `--node-modules ./node_modules` (single-package repo, no monorepo hoisting).

## Fixes applied

- **[GENERAL] `vite.config.ts` had no `rollupOptions.external`, so the library build inlined React**
  (`dist/index.es.js` was 781 KB with zero import statements; `ReactCurrentDispatcher` appeared 11×).
  In the preview runtime that is a second React next to `_vendor/react.js` → "Invalid hook call" and
  `TypeError: Cannot read properties of null (reading 'useRef')`. DatePicker failed outright (23 errors,
  `[RENDER] root empty`); everything else was one code path away from the same fault.
  Fix: `build.rollupOptions.external: [/^react($|\/)/, /^react-dom($|\/)/]`. dist 781 KB → 163 KB,
  `_ds_bundle.js` 706 KB → 209 KB, 54/54 previews render clean.
  **This is a change to the repo's own build config, not to design-sync config** — keep it across upstream merges.
- `react-aria-components` is used ONLY by 3 story files (DatePicker, SeparatedDatePicker, one more) —
  never by the components themselves. It is bundled into those previews by esbuild, which is correct.
- `[CSS_FROM_STORYBOOK]` is expected and load-bearing: `dist/*.css` is only 0.66 KB because all component
  styling is Tailwind utilities. The real 207 KB compiled stylesheet is scraped from `sb-reference`.
  **Never delete `.design-sync/sb-reference/` before a build** — without it the DS ships unstyled.

## Title mapping (`cfg.titleMap`)

Story titles are Japanese (`title: 'Component/ボタン'`) while exports are English (`Button`), so every
component needed a `titleMap` entry — without it only 12/61 resolved. The English `id:` field
(`'Component/DADS v2/Button'`) is NOT what the converter keys on; it keys on the title's segments.

`titleParts` scans title segments right-to-left for the first that is a package export. Consequences:

- `Component/<parent>/Parts/<X>` where `<X>` is not an export folds into `<parent>`'s card
  (e.g. `Body` → EmergencyBanner / NotificationBanner). Rendering still works because the stories use
  named imports that match the export names (`import { EmergencyBannerBody } from './Body'`).
- Where `<X>` IS an export it must be mapped explicitly or it attaches to the wrong component:
  `Heading` → `EmergencyBannerHeading`, `Button` → `EmergencyBannerButton` (otherwise the EmergencyBanner
  parts stories landed on the main `Heading`/`Button` cards).

### Title collisions (segment shared by two components — titleMap cannot disambiguate)

| Segment | Claimants | Resolution |
|---|---|---|
| `Body` | EmergencyBannerBody, NotificationBannerBody | left unmapped → each folds into its own parent card |
| `Button` | EmergencyBannerButton, LanguageSelectorButton | mapped to EmergencyBannerButton; LanguageSelector's story skipped. **LanguageSelectorButton therefore has no card** (still exported and usable) |
| `モーダルダイアログ` | ModalDialog (v2), v1/Dialog | mapped to ModalDialog; the 3 v1 Dialog stories skipped (v1 `Dialog` is not exported — the cells would have thrown) |

### Excluded (`titleMap: null`) — no package export exists

`カード` / `カレンダー` / `テーブル` / `ドロワー` are **stories-only example compositions**
(`src/components/Card/index.ts` literally says "Card has no shared component — this package exports only
Stories"). `スクロールトップボタン` (deprecated) and `ページネーション` (v1) are not in `src/index.ts` either.
There is nothing to bind a card to; they cannot be synced without hand-authoring components.

### Skipped stories (`cfg.overrides.<Name>.skip`)

- `NotificationBanner`: `…parts-icon--playground` — `NotificationBannerIcon` exists in
  `parts/Icon.tsx` but is **missing from `src/components/NotificationBanner/index.ts`**, so
  `window.DADS.NotificationBannerIcon` is undefined. Upstream oversight; re-check on version bumps.
- `EmergencyBannerButton`, `ModalDialog`: see the collision table above.

## Card presentation (`cfg.overrides`)

- `cardMode: "column"` — Button, LanguageSelector, SearchBox (stories wider than a grid cell).
- `cardMode: "single"` + `primaryStory: "Playground"` — DatePicker, SeparatedDatePicker
  (`WithCalendar` opens a portal popover that escapes any cell).

## Known warnings (triaged — not new problems)

- `[DOCS_UNMAPPED]` on 51/54: the repo has only 4 component-level `.mdx`
  (SearchBox, ResourceList, StepNavigation, and Card which is excluded). Nothing to map.
- `[RENDER_THIN]` on 8 icon parts (CloseIcon, CloseWithLabelIcon, HamburgerIcon, HamburgerWithLabelIcon,
  LanguageSelectorArrowIcon, LanguageSelectorGlobeIcon, LanguageSelectorGlobeWithLabelIcon,
  NotificationBannerMobileClose): bare SVG icons with no text — legitimately "thin" forever.
- 48/54 generated `.d.ts` carry React's internal callback-ref type on the `ref` prop
  (`DO_NOT_USE_OR_YOU_WILL_BE_FIRED_CALLBACK_REF_RETURN_VALUES`). It comes from
  `React.ComponentPropsWithRef` in the upstream `dist/*.d.ts` and is verbose but accurate; `ref` is not a
  prop a design agent writes. The only knobs are `cfg.dtsPropsFor.<Name>` (48 entries — impractical) or a
  lib fork. Left as-is deliberately.
- Groups are derived from the title segment before the component name. Japanese segments slugify to
  empty, so `日付ピッカー` and `フォームコントロールラベル` components land in group `misc`
  (DatePicker, SeparatedDatePicker, Label, Legend, RequirementBadge, StatusBadge, SupportText).
  Cosmetic only; there is no group override knob.

## Fonts

There is **no `@font-face` anywhere in the shipped CSS**. The DS asks for `'Noto Sans JP'` /
`'Noto Sans Mono'` and gets them from two `@import url("https://fonts.googleapis.com/…")` lines that
`.storybook/globals.css` declares and that survive into the top of the scraped `_ds_bundle.css` —
which `styles.css` `@import`s, so rendered designs inherit them. That is why the build emits no
`[FONT_MISSING]` and why both compare panels render identical Japanese type: they load the font the
same way. Consequence to know: **the font is fetched from fonts.googleapis.com at render time**; with
no egress to that host the DS falls back to `-apple-system, BlinkMacSystemFont, sans-serif`.
`.storybook/preview-head.html` also sets `document.documentElement.lang = "ja"`; Noto Sans JP is
JP-specific so glyph selection does not depend on it, but keep it in mind for any lang-sensitive work.

## Preview-only behaviour

- `storybook/test` (and every `@storybook/*` module) is stubbed to inert no-ops in preview builds, so
  **`play` functions never run**. ModalDialog is the only component in this repo that opens its stories
  through `play` (`userEvent.click(canvas.getByText('…'))`) — without a fix its card showed just the
  closed trigger button while storybook showed the open dialog.
  Fix: owned `.design-sync/previews/ModalDialog.tsx` wraps each composed story in an `AutoOpen`
  component that clicks the story's first `<button>` once on mount — the same thing every one of its
  `play` functions does, with no story JSX re-authored. Paired with `cardMode: "single"` because the
  `<dialog>` renders in the browser top layer and cannot be contained by a grid cell.
  **If upstream adds `play` to other stories, they need the same treatment** — grep `play:` under
  `src/**/*.stories.tsx` on every re-sync.
- Storybook's canvas measures only a story's INLINE content, so top-layer content (`<dialog>`, popovers)
  is cropped out of the *reference* capture (ModalDialog's reference shots are ~60px tall). The preview
  legitimately renders more than the reference there; that is framing, not a defect.
- Storybook autofocuses the first focusable element, so reference shots sometimes carry a focus ring the
  preview lacks (seen on Image/WithLink).

## Verification findings (folded from fan-out learnings)

- The generated `.cache/previews/*.tsx` wrappers are faithful for almost this entire DS: waves A/C/D
  (20 components, ~60 stories) needed **zero** owned previews and **zero** config overrides. The stories
  are plain inline JSX with no fixtures, no providers and no portals, so the module-compile preview path
  reproduces them exactly. ModalDialog remains the only owned preview in the repo.
- `MenuListBox`'s Playground story ships the listbox CLOSED (no `play`, no `defaultOpen`), so it needs no
  `cardMode` — capture recorded `portal: false`. If upstream adds an open-state story it will need
  `cardMode: "single"`.
- Radio/Checkbox `Standalone` stories are a single bare control with no label — legitimately tiny shots,
  correct on both sides, not a `[RENDER_THIN]`-class problem.
- **Capture framing, not a defect (applies DS-wide):** the preview panel shoots at a fixed 900x700
  viewport while the storybook canvas auto-sizes to its content. Any story taller than ~700px is
  therefore clipped on the preview side of the compare sheet — NotificationBanner's tall multi-variant
  stories (sb shots 960–1290px) are the clearest case. The *shipped* cards are unaffected (`[GRID_OVERFLOW]`
  polices those separately and flagged only 5 components). The knob, if fuller framing is ever wanted, is
  `cfg.overrides.<Name>.viewport` — it is the capture viewport, so setting it re-grades the component.
- Japanese text wraps at different points in the two panels because they are different widths. Ignored
  per the rubric; it shows up on nearly every text-bearing component and is never a `close`.
- Animated components (ProgressIndicator's spinner/linear loops) need NO per-component handling: the
  capture harness fast-forwards animations and freezes the clock, so both panels settle on the same
  frame. Verified at full resolution.
- Carousel's `Container (Multi Slides)` and `Container (Multi Slides without Links)` produce
  byte-identical preview shots. That is correct — the two storybook shots differ only by a 9x2px sliver
  near the pager, so the link/no-link variants are visually indistinguishable by design.
- Typography was verified numerically, not by eye: ink-bounding boxes for Heading, Link, Dl, List and
  ChipLabel are pixel-identical across panels (constant 24px page-padding offset aside), and glyph shapes
  are Noto, not the `-apple-system` fallback. There is no typography-scale or font regression.

## Re-sync risks

- The `vite.config.ts` externals fix is the single most important thing to preserve. If an upstream merge
  drops it, `dist` silently re-inlines React and previews break with hook errors.
- `titleMap` is keyed on Japanese title segments. Upstream renaming a title (or adding a new component)
  needs a new entry, or the component is silently dropped with `[TITLE_UNMAPPED]`.
- The 3 collisions above are load-bearing: a new `Parts/Body`-style story under a third parent, or a new
  export named after an existing segment, will re-open them.
- `NotificationBannerIcon` may become exported upstream — drop its skip entry if so.
- **Partial verification to know about:** NotificationBanner's tall stories were graded from the visible
  (unclipped) region only — see the capture-framing note above. Every visible banner matched, but the
  tails of those stories have never been compared. Set `cfg.overrides.NotificationBanner.viewport` if a
  future run wants them fully framed. The same applies to **ResourceList/`Multiple Items`** (1420px tall;
  visible 健康診断/給与明細 groups matched, trailing member-list and payment-radio groups never compared)
  and **List/`Playground`** (920px tall; clipped after the third nested item). All three were judged on
  their visible regions; `cfg.overrides.<Name>.viewport` is the knob and it re-grades the component.
