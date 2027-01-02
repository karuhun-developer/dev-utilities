# Karuhun DevUtils design direction

Hallmark direction: **Ink (adapted monochrome)** with **Index-First** macrostructure, stamped inside `src/styles/global.css`.

Waiver: strict achromatic black, white, and zinc palette per user request matching `karuhundeveloper.com`. No chromatic accent hue is used anywhere in the interface.

## Idea

Karuhun DevUtils is an editorial utility directory and browser workbench for 52 local tools. Instead of wrapping every category and tool inside rounded bento boxes or floating card grids, the interface sits directly on crisp paper separated by 1px hairline rules. Navigation is the layout: search is visible on the first screen, categories act as ruled horizontal bands with an index rail, and each tool row uses a consistent icon, title, concise description, and subtle arrow.

## Palette

### Light (`:root`)

| Token | Value | Role |
|---|---|---|
| `--paper` | `#ffffff` | Page base |
| `--surface` | `#fafafa` | Panels and subtle wells |
| `--surface-2` | `#f4f4f5` | Hover washes, active nav row, inset wells |
| `--ink` | `#09090b` | Headings, body copy, strong rules |
| `--ink-soft` | `#27272a` | Secondary strong copy |
| `--muted` | `#52525b` | Secondary copy and metadata (7.4:1 on white) |
| `--line` | `#e4e4e7` | Structural hairline dividers |
| `--line-strong` | `#a1a1aa` | Emphasized dividers |
| `--line-control` | `#71717a` | Interactive field and control borders (4.8:1 on white) |
| `--accent` | `#09090b` | Primary action fill, active bar, focus ring |
| `--on-accent` | `#ffffff` | Text on primary action |

### Dark (`[data-theme="dark"]`)

| Token | Value | Role |
|---|---|---|
| `--paper` | `#09090b` | Page base |
| `--surface` | `#121215` | Panels and subtle wells |
| `--surface-2` | `#1c1c20` | Hover washes, active nav row, inset wells |
| `--ink` | `#fafafa` | Headings, body copy, strong rules |
| `--ink-soft` | `#d4d4d8` | Secondary strong copy |
| `--muted` | `#a1a1aa` | Secondary copy and metadata (7.5:1 on paper) |
| `--line` | `#27272a` | Structural hairline dividers |
| `--line-strong` | `#52525b` | Emphasized dividers |
| `--line-control` | `#71717a` | Interactive field and control borders (3.9:1 on surface) |
| `--accent` | `#fafafa` | Primary action fill, active bar, focus ring |
| `--on-accent` | `#09090b` | Text on primary action |

Legacy Tailwind utility colors are remapped to these monochrome tokens, with `input`, `select`, and `textarea` edges explicitly bound to `--line-control` so form borders stay at 3:1+ contrast in both themes. Video wrappers stay dark in dark mode, and document previews/signature pads stay white because they represent paper.

## Typography

- Display and body: **Epilogue Variable** (`@fontsource-variable/epilogue`).
- Codes, counts, byte sizes, keyboard hints, numeric readouts: **IBM Plex Mono** (`400`, `500`) with `tabular-nums`.
- Running weights are strictly capped at three: `400`, `500`, and `700`. Tailwind `font-semibold` maps to `500`; `font-extrabold` and `font-black` map to `700`.
- Minimum functional text size is `11px` (`.code-tile`, `.jump-count`, `.nav-count`); body prose starts at `14px` to `15px`.
- Headings use sentence case with `text-wrap: balance`; body ledes use `text-wrap: pretty`. No eyebrows before `<h1>`.

## Layout

- **Shell**: sticky 56px translucent header with hairline rule, brand mark, theme toggle, GitHub, and `karuhundeveloper.com` links. Left directory rail (268px desktop, off-canvas drawer below 900px) with persistent scroll position (`sessionStorage`) and live search.
- **Active nav marker**: subtle `--surface-2` wash with a 2px vertical ink rule on the left (replacing loud full-width solid blocks).
- **Home (`/`)**: Index-First editorial page. Asymmetric hero row (`<h1>` left, short lede and `#home-search` right), ruled horizontal category jump bar with icons and tabular counts, full-width PDF workbench ledger organized into four single-column ruled groups, and horizontal category ledger bands (`IMG`, `AV`, `TXT`, `DEV`, `KEY`, `QR`) with zero orphan rows (2 columns strictly for even tool counts, 1 column for odd counts).
- **PDF hub (`/pdf`)**: `<h1>` first, lede and inline metadata beneath, followed by four hairline-ruled ledger bands matching the home grammar.
- **Tool pages**: `ToolHeader` places the inline icon and `<h1>` first, lede below, and quiet mono metadata underneath. Single worksheet flow: dropzone/input first, settings, primary action, result. Empty dropzone pages (such as Merge PDF) show a quiet three-column hairline facts strip beneath the dropzone.
- **Word Counter (`/word-counter`)**: refactored onto the hairline `.metric-grid` and `.metric-pair` components to replace legacy rounded stat cards and inverted white slabs in dark mode.
- **Iconography**: action-specific inline monochrome SVG glyphs without nested bordered boxes around every row icon.

## Motion and Accessibility

- Only compositor-friendly properties (`color`, `background-color`, `border-color`, `opacity`, `transform`) transition, at `120ms`. No `transition: all`, no animated `top` or `width`.
- `prefers-reduced-motion: reduce` disables smooth scrolling and collapses animations/transitions.
- `overflow-x: clip` on both `html` and `body`.
- Instant `2px` `:focus-visible` outline at 3:1+ contrast, plus explicit `:active` and `:disabled` states.

## Theme

Both light and dark themes share one token layer and switch via `#theme-toggle`, persisting `karuhun-theme` in `localStorage` and applying `data-theme` before first paint to prevent flashing.
