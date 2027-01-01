# Karuhun DevUtils design direction

Reading this as: a browser utility workbench for developers and office workers, in a cool lavender bento tile language with a light and dark theme, with dial ENERGY 2 / RHYTHM 3 / MOTION 1.

Dial: ENERGY 2 / RHYTHM 3 / MOTION 1

## Idea

The product is a workbench made of tiles. Files arrive in one tile, settings live in another, and the result is written back in a third. The home page presents the bench as a bento mosaic because the content genuinely differs in size: one search-led entry tile, one dotted canvas tile holding the category index, one PDF workbench tile with 24 tools, and smaller category tiles for everything else. The rest of the site keeps the same tile grammar with fewer, flatter surfaces.

The visual identity comes from four things:

1. A cool lavender-tinted paper base with deep indigo ink in light mode, and a midnight slate base with soft cool ink in dark mode. It replaces the earlier warm beige palette the user rejected.
2. Category index codes (`PDF`, `IMG`, `AV`, `TXT`, `DEV`, `KEY`, `QR`) paired with matching category icons and distinct per-category icon tints, used consistently in navigation, tool rows, and tool headers.
3. One indigo accent reserved for the primary action, the current navigation marker, links, and focus rings. Per-category tints appear only on icon tiles, not on large surfaces.
4. A dotted canvas motif used only on the home entry tile: the user asked for a bento hero inspired by a dotted-canvas reference, and the dot field marks the starting workspace without spreading decoration across every page.

## Palette

### Light

| Token | Value | Role |
|---|---|---|
| `--paper` | `#F4F5FB` | Page base |
| `--surface` | `#FFFFFF` | Panels, inputs, result areas |
| `--surface-2` | `#E9EBF6` | Thumb wells, inset surfaces |
| `--ink` | `#171A2B` | Headings, body copy |
| `--ink-soft` | `#33374F` | Secondary body copy |
| `--muted` | `#565C78` | Secondary copy and metadata |
| `--line` | `#DDE0EE` | Rules and control borders |
| `--line-strong` | `#878DA8` | Hover and emphasized dividers, control borders |
| `--accent` | `#4451E6` | Primary buttons, active marker, focus ring |
| `--accent-strong` | `#3540C9` | Primary hover and pressed |
| `--accent-soft` | `#ECEEFF` | Active option tint, drag tint |
| `--on-accent` | `#FFFFFF` | Text on accent |
| `--success` | `#16684F` | Success state text |
| `--success-soft` | `#E7F5F0` | Success state surface |
| `--warning` | `#7A4B12` | Caution notes |
| `--warning-soft` | `#FBF2DC` | Warning surface |
| `--danger` | `#A12837` | Error text |
| `--danger-soft` | `#FBEAEC` | Error surface |

### Dark

| Token | Value | Role |
|---|---|---|
| `--paper` | `#10121C` | Page base |
| `--surface` | `#181B29` | Panels, inputs, result areas |
| `--surface-2` | `#212538` | Thumb wells, inset surfaces |
| `--ink` | `#F1F3FB` | Headings, body copy |
| `--ink-soft` | `#CED3E6` | Secondary body copy |
| `--muted` | `#9AA1BC` | Secondary copy and metadata |
| `--line` | `#2E334A` | Rules and control borders |
| `--line-strong` | `#6A7190` | Hover and emphasized dividers, control borders |
| `--accent` | `#8F9BFF` | Primary buttons, active marker, focus ring |
| `--accent-strong` | `#B2BBFF` | Primary hover and pressed |
| `--accent-soft` | `#1C2144` | Active option tint, drag tint |
| `--on-accent` | `#0D1030` | Text on accent |
| `--success` | `#6FD3AE` | Success state text |
| `--success-soft` | `#122B24` | Success state surface |
| `--warning` | `#E6B96C` | Caution notes |
| `--warning-soft` | `#2C2312` | Warning surface |
| `--danger` | `#F48B95` | Error text |
| `--danger-soft` | `#31171C` | Error surface |

Neutral tokens are excluded from the palette count. Core colors are paper, surface, and ink, with one accent. Legacy Tailwind utility colors are remapped to these tokens so older tool pages inherit the same palette in both themes.

### Icon tints

Every tool row, category tile, PDF hub group, and tool page header carries a 24 to 38px icon tile using its category or group tint. Seven tints exist, each defined once for light and dark mode with `-fg` (glyph), `-bg` (tile fill), and `-bright` (inverted PDF band):

| Tint | Light glyph / tile | Dark glyph / tile | Used by |
|---|---|---|---|
| indigo | `#4350E0` / `#EEF0FF` | `#A9B3FF` / `#1E2347` | PDF Organize, PDF tools |
| cyan | `#0E7490` / `#E4F5FA` | `#7AD2EA` / `#12303B` | Images |
| plum | `#93398F` / `#F8EBF7` | `#E0A6DD` / `#321D34` | Media |
| amber | `#B45309` / `#FDF1DE` | `#F5C27C` / `#34250F` | Text, PDF Edit |
| teal | `#0F766E` / `#E5F6F1` | `#7BD8C8` / `#12322E` | Data, PDF Convert |
| rose | `#BE3453` / `#FCEBEF` | `#F59BAC` / `#351A22` | Security, PDF Secure |
| lime | `#4D7C0F` / `#F1F8E2` | `#B4DF74` / `#243214` | QR |

The structured catalog lives in `src/lib/toolVisuals.ts`: one icon and one tint per tool, group, and category. Icons are line glyphs drawn for the specific action (merge, split, compress, crop, sign, redact, ocr, barcode), not generic sparkles or stars.

## Typography

- Interface: IBM Plex Sans Variable. It is a technical humanist face that stays readable in dense directories and long Indonesian or English labels.
- Codes, byte counts, page numbers, keyboard hints: IBM Plex Mono. It is used only where monospaced alignment helps scanning.
- Headings use sentence case. No wide-tracked uppercase eyebrows.

## Layout

- Desktop: compact top header (56px), left directory rail (288px), main worksheet with a 1120px measure.
- Tablet and mobile: the directory becomes an off-canvas drawer opened by a labeled Menu button. Escape closes it, and focus returns to the trigger.
- Sidebar: the directory is long, so its scroll position persists in sessionStorage across page navigations. Every category summary carries its category icon.
- Home: bento hero with three unequal tiles: a 7-column entry tile for the headline, search, and jump links; a 5-column dotted canvas tile with the category index; a 5-column PDF quick-links tile. Below it, a full-width inverted PDF workbench tile with all 24 PDF tools, then a bento directory where category tiles span two columns or one according to how many tools they hold.
- PDF hub: bento groups with wide tiles for Organize and Convert and narrower tiles for Edit and Secure.
- Tool pages: one worksheet column. The first control is the file or text input, followed by settings, one primary action, then the result. The primary action is the only filled accent button on the page.
- Legacy tool pages keep their form structure but inherit the palette tokens, panel borders, input styling, and focus rings.

## Motion

Motion dial 1: hover, focus, progress, and disclosure states only. Transitions are 120ms and disabled under `prefers-reduced-motion: reduce`.

## Theme

Both light and dark themes ship with a working toggle in the header. The initial theme follows the saved `karuhun-theme` value in localStorage, then the system preference, and is applied before first paint to avoid a flash. The toggle updates `data-theme` on `<html>`, persists the choice, and swaps token values across the shell, authored tool pages, and legacy tool pages. PDF page previews and signature pads stay white because they represent paper documents.

## Decisions and reasons

- Cool lavender paper in light mode and midnight slate in dark mode: the earlier warm beige palette was rejected by the user as unpleasant; this palette stays cohesive with the indigo accent and per-category icon tints.
- Icon tile on every tool entry: the user asked for icons on PDF hub rows and the tool grid. Each tool has its own relevant glyph and category tint, while large surfaces stay neutral so directories remain scannable.
- Bento home mosaic: user explicitly requested a bento direction inspired by a dotted-canvas hero; the content has genuinely unequal parts, so tile spans follow tool counts and importance.
- Dotted canvas only in the home entry tile: gives the home hero its requested reference motif without turning the whole site into a patterned template.
- Inverted PDF workbench tile: makes the 24-tool PDF suite the single focal point on home and on the hub.
- Category icons plus index codes: icons were restored because the user missed the old sidebar and header icons; they use small, relevant line glyphs, and codes keep monochrome scanning stable.
- No emoji in UI copy: removes decoration that competes with file names and status text.
- Flat tiles with 1px rules: state belongs to text and controls, not floating shadows.
- 8 to 18px radii: controls are crisp, tiles are softer, nothing is pill-shaped except small numeric flags.
- Single accent: the filled action on each tool page and the current nav marker are the only places color shouts.
- Sidebar scroll persistence: the directory holds 52 tools, so returning to the previous position matters more than resetting to the top.
- Toggle instead of fixed light theme: the previous fixed-light rule was rejected; both modes now share one token system so the choice is real on every page.
