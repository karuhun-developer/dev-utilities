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

- **Shell**: sticky 56px translucent header with hairline rule, brand mark (inverted in dark mode), `Search tools (Ctrl K)` command palette trigger, theme toggle, GitHub, and `karuhundeveloper.com` links. Left directory rail (268px desktop, off-canvas drawer below 900px) with inline pre-paint restoration of scroll position and `<details>` open/closed state (`sessionStorage`), auto-scrolling the active tool into view when off-screen, and guarding against search overwriting saved scroll.
- **Command palette (`#cmdk-dialog`)**: native `<dialog>` launcher triggered via `Ctrl+K` / `Cmd+K`, `/`, or header/hero buttons. Supports instant filtering across all 52 tools, arrow-key navigation, `Enter` to open, and `Esc` to close.
- **Home (`/`)**: monochrome architectural workbench inspired by Vercel Geist, Linear, and Raycast:
  - Drafting-grid hero stage with subtle SVG grain, display `<h1>`, inline search with `Ctrl K` badge, quick tool pills, interactive launchpad index panel, and a 4-column crosshair-tick metric strip (`52` utilities, `24` PDF, `12` images, `0` uploads).
  - Horizontal category jump bar (single row on desktop, wrapping cleanly on mobile).
  - **Varied section cadence with zero orphan rows**: **PDF** (`2×2` blueprint spotlight panels with custom monochrome SVG schematics), mid-page **Custom Project** drafting-grid banner (`t.me/bayurifkialgh`), **Images** (`3×4` tactile tile grid), **Audio & Video** (`3` blueprint cards), **Text & Writing** (`2` split cards), **Data & Developer** (terminal-style ruled ledger with mono format tags), **Security & Generators** (`2×2` spec cards), **QR & Barcode** (`3` blueprint cards), and a bottom **2-column split banner** pairing custom project inquiries (`t.me/bayurifkialgh`) with an inverted high-contrast donation card (`saweria.co/warukunai`). Global footer repeats quiet inline links on all pages.
- **Category hubs (`/pdf`, `/images`, `/media`, `/text`, `/developer`, `/security`, `/qr`)**: shared `CategoryHub` architecture (with `pdf.astro` rendering the 2×2 blueprint panels). Each hub includes breadcrumbs, `<h1>`, inline metadata separated by `/`, category-specific layout, FAQ section, 3×2 cross-hub navigation grid, and `BreadcrumbList` + `CollectionPage`/`ItemList` + `FAQPage` JSON-LD. Every sidebar group includes an `All ... tools` link pointing to its hub.
- **Tool pages**: `ToolHeader` places the inline icon and `<h1>` first, lede below, and quiet mono metadata underneath. Single worksheet flow: dropzone/input first, settings, primary action, result. Empty dropzone pages (such as Merge PDF) show a quiet three-column hairline facts strip beneath the dropzone.
- **Word Counter (`/word-counter`)**: refactored onto the hairline `.metric-grid` and `.metric-pair` components to replace legacy rounded stat cards and inverted white slabs in dark mode.
- **Iconography and motion**: action-specific inline monochrome SVG glyphs, cursor-tracking radial spotlight border/surface sheen (`.spotlight-card`, disabled on touch and reduced-motion), diagonal hover arrows (`↗`).

## Motion and Accessibility

- Only compositor-friendly properties (`color`, `background-color`, `border-color`, `opacity`, `transform`) transition, at `120ms`. No `transition: all`, no animated `top` or `width`.
- `prefers-reduced-motion: reduce` disables smooth scrolling and collapses animations/transitions.
- `overflow-x: clip` on both `html` and `body`.
- Instant `2px` `:focus-visible` outline at 3:1+ contrast, plus explicit `:active` and `:disabled` states.

## Theme

Both light and dark themes share one token layer and switch via `#theme-toggle`, persisting `karuhun-theme` in `localStorage` and applying `data-theme` before first paint to prevent flashing.
