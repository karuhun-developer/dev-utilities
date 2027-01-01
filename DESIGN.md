# Karuhun DevUtils design direction

Reading this as: a browser utility workbench for developers and office workers, in a black and white zinc bento tile language with a light and dark theme, with dial ENERGY 2 / RHYTHM 3 / MOTION 1.

Dial: ENERGY 2 / RHYTHM 3 / MOTION 1

## Idea

The product is a workbench made of tiles. Files arrive in one tile, settings live in another, and the result is written back in a third. The home page presents the bench as a bento mosaic because the content genuinely differs in size: one search-led entry tile, one dotted canvas tile holding the category index, one PDF workbench tile with 24 tools, and smaller category tiles for everything else. The rest of the site keeps the same tile grammar with fewer, flatter surfaces.

The visual identity comes from four things:

1. A pure black and white zinc palette matching the parent site at karuhundeveloper.com: white surfaces on zinc-50 paper with zinc-900 ink in light mode, and zinc-950 paper with zinc-900 tiles and zinc-50 ink in dark mode. No hue anywhere in the interface.
2. Category index codes (`PDF`, `IMG`, `AV`, `TXT`, `DEV`, `KEY`, `QR`) paired with matching category icons in neutral icon tiles, used consistently in navigation, tool rows, and tool headers.
3. One black accent (white in dark mode) reserved for the primary action, the current navigation marker, links, and focus rings. Color is not used to separate categories; icons and codes do that work.
4. A dotted canvas motif used only on the home entry tile: the user asked for a bento hero inspired by a dotted-canvas reference, and the dot field marks the starting workspace without spreading decoration across every page.

## Palette

### Light

| Token | Value | Role |
|---|---|---|
| `--paper` | `#FAFAFA` | Page base |
| `--surface` | `#FFFFFF` | Panels, inputs, result areas |
| `--surface-2` | `#F4F4F5` | Thumb wells, inset surfaces |
| `--ink` | `#18181B` | Headings, body copy |
| `--ink-soft` | `#3F3F46` | Secondary body copy |
| `--muted` | `#52525B` | Secondary copy and metadata |
| `--line` | `#E4E4E7` | Rules and control borders |
| `--line-strong` | `#A1A1AA` | Hover and emphasized dividers, control borders |
| `--accent` | `#18181B` | Primary buttons, active marker, focus ring |
| `--accent-strong` | `#000000` | Primary hover and pressed |
| `--accent-soft` | `#F4F4F5` | Active option tint, drag tint |
| `--on-accent` | `#FFFFFF` | Text on accent |
| `--success` | `#18181B` | Success state text |
| `--success-soft` | `#F4F4F5` | Success state surface |
| `--warning` | `#3F3F46` | Caution notes |
| `--warning-soft` | `#F4F4F5` | Warning surface |
| `--danger` | `#18181B` | Error text |
| `--danger-soft` | `#F4F4F5` | Error surface |

### Dark

| Token | Value | Role |
|---|---|---|
| `--paper` | `#09090B` | Page base |
| `--surface` | `#18181B` | Panels, inputs, result areas |
| `--surface-2` | `#27272A` | Thumb wells, inset surfaces |
| `--ink` | `#FAFAFA` | Headings, body copy |
| `--ink-soft` | `#D4D4D8` | Secondary body copy |
| `--muted` | `#A1A1AA` | Secondary copy and metadata |
| `--line` | `#3F3F46` | Rules and control borders |
| `--line-strong` | `#71717A` | Hover and emphasized dividers, control borders |
| `--accent` | `#FAFAFA` | Primary buttons, active marker, focus ring |
| `--accent-strong` | `#FFFFFF` | Primary hover and pressed |
| `--accent-soft` | `#27272A` | Active option tint, drag tint |
| `--on-accent` | `#09090B` | Text on accent |
| `--success` | `#FAFAFA` | Success state text |
| `--success-soft` | `#27272A` | Success state surface |
| `--warning` | `#E4E4E7` | Caution notes |
| `--warning-soft` | `#27272A` | Warning surface |
| `--danger` | `#FAFAFA` | Error text |
| `--danger-soft` | `#27272A` | Error surface |

The palette is intentionally achromatic: paper, surface, ink, lines, states, and accent are all neutral zinc values from the same Tailwind scale used on karuhundeveloper.com. Semantic states stay black and white instead of using colored badges; icons, labels, and borders carry the meaning. Legacy Tailwind utility colors are remapped to these tokens so older tool pages inherit the same black and white palette in both themes.

### Icon tiles

Every tool row, category tile, PDF hub group, and tool page header carries a 24 to 38px icon tile. Tint slots from `src/lib/toolVisuals.ts` remain as structural classes, but all seven resolve to the same neutral values: glyph `#3F3F46` on `#F4F4F5` in light mode and glyph `#E4E4E7` on `#27272A` in dark mode. Icons are line glyphs drawn for the specific action (merge, split, compress, crop, sign, redact, OCR, barcode), not generic sparkles or stars.

## Typography

- Interface: IBM Plex Sans Variable. It is a technical humanist face that stays readable in dense directories and long Indonesian or English labels.
- Codes, byte counts, page numbers, keyboard hints: IBM Plex Mono. It is used only where monospaced alignment helps scanning.
- Headings use sentence case. No wide-tracked uppercase eyebrows.

## Layout

- Desktop: compact top header (56px), left directory rail (288px), main worksheet with a 1120px measure.
- Tablet and mobile: the directory becomes an off-canvas drawer opened by a labeled Menu button. Escape closes it, and focus returns to the trigger.
- Sidebar: the directory is long, so its scroll position persists in sessionStorage across page navigations. Every category summary carries its category icon.
- Home: bento hero with three unequal tiles: a 7-column entry tile for the headline, search, and jump links; a 5-column dotted canvas tile with the category index; a 5-column PDF quick-links tile. Below it, a full-width white PDF workbench tile with all 24 PDF tools, then a bento directory where category tiles span two columns or one according to how many tools they hold.
- PDF hub: bento groups with wide tiles for Organize and Convert and narrower tiles for Edit and Secure.
- Tool pages: one worksheet column. The first control is the file or text input, followed by settings, one primary action, then the result. The primary action is the only filled accent button on the page.
- Legacy tool pages keep their form structure but inherit the palette tokens, panel borders, input styling, and focus rings.

## Motion

Motion dial 1: hover, focus, progress, and disclosure states only. Transitions are 120ms and disabled under `prefers-reduced-motion: reduce`.

## Theme

Both light and dark themes ship with a working toggle in the header. The initial theme follows the saved `karuhun-theme` value in localStorage, then the system preference, and is applied before first paint to avoid a flash. The toggle updates `data-theme` on `<html>`, persists the choice, and swaps token values across the shell, authored tool pages, and legacy tool pages. PDF page previews and signature pads stay white because they represent paper documents.

## Decisions and reasons

- Black and white zinc palette: the user rejected both the warm beige and cool indigo palettes and pointed at karuhundeveloper.com. The parent site uses zinc neutrals with white paper, zinc-50 sections, and zinc-900 dark blocks, so this product now uses the same achromatic scheme in light and dark mode.
- Icon tile on every tool entry: the user asked for icons on PDF hub rows and the tool grid. Each tool has its own relevant glyph in a neutral tile, so directories stay scannable without adding hue.
- Bento home mosaic: user explicitly requested a bento direction inspired by a dotted-canvas hero; the content has genuinely unequal parts, so tile spans follow tool counts and importance.
- Dotted canvas only in the home entry tile: gives the home hero its requested reference motif without turning the whole site into a patterned template.
- Light PDF workbench tile: full width and 24 tools make the PDF suite the focal point without a large black slab; the user reported the site felt visually heavy after the monochrome switch, so dark fills are reserved for buttons and the active navigation state.
- Category icons plus index codes: icons were restored because the user missed the old sidebar and header icons; they use small, relevant line glyphs, and codes keep monochrome scanning stable.
- No emoji in UI copy: removes decoration that competes with file names and status text.
- Flat tiles with 1px rules: state belongs to text and controls, not floating shadows.
- 8 to 18px radii: controls are crisp, tiles are softer, nothing is pill-shaped except small numeric flags.
- Single accent: the filled action on each tool page and the current nav marker use the opposite ink value (black on light, white on dark), the only contrast event on an otherwise achromatic page.
- Sidebar scroll persistence: the directory holds 52 tools, so returning to the previous position matters more than resetting to the top.
- Toggle instead of fixed light theme: the previous fixed-light rule was rejected; both modes now share one token system so the choice is real on every page.
