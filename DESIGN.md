# Karuhun DevUtils design direction

Reading this as: a browser utility workbench for developers and office workers, in a warm bento tile language with a light and dark theme, with dial ENERGY 2 / RHYTHM 3 / MOTION 1.

Dial: ENERGY 2 / RHYTHM 3 / MOTION 1

## Idea

The product is a workbench made of tiles. Files arrive in one tile, settings live in another, and the result is written back in a third. The home page presents the bench as a bento mosaic because the content genuinely differs in size: one search-led entry tile, one dotted canvas tile holding the category index, one PDF workbench tile with 24 tools, and smaller category tiles for everything else. The rest of the site keeps the same tile grammar with fewer, flatter surfaces.

The visual identity comes from four things:

1. A warm paper surface with dark ink in light mode, and a warm charcoal surface with paper ink in dark mode, never the default cool grey dashboard.
2. Category index codes (`PDF`, `IMG`, `AV`, `TXT`, `DEV`, `KEY`, `QR`) plus matching category icons, used consistently in navigation and tool headers.
3. One burnt-orange accent reserved for the primary action, the current navigation marker, links, and focus rings.
4. A dotted canvas motif used only on the home entry tile: the user asked for a bento hero inspired by a dotted-canvas reference, and the dot field marks the starting workspace without spreading decoration across every page.

## Palette

### Light

| Token | Value | Role |
|---|---|---|
| `--paper` | `#F3EEE4` | Page base |
| `--surface` | `#FFFDF8` | Panels, inputs, result areas |
| `--surface-2` | `#E9E2D4` | Thumb wells, inset surfaces |
| `--ink` | `#1C1A15` | Headings, body copy |
| `--ink-soft` | `#35322B` | Secondary body copy |
| `--muted` | `#5E584C` | Secondary copy and metadata |
| `--line` | `#D6CCBA` | Rules and control borders |
| `--line-strong` | `#8C806B` | Hover and emphasized dividers, control borders |
| `--accent` | `#A93416` | Primary buttons, active marker, focus ring |
| `--accent-strong` | `#86260E` | Primary hover and pressed |
| `--accent-soft` | `#FBF1E9` | Active option tint, drag tint |
| `--on-accent` | `#FFFDF8` | Text on accent |
| `--success` | `#256348` | Success state text |
| `--success-soft` | `#E9F2EC` | Success state surface |
| `--warning` | `#7A4B12` | Caution notes |
| `--warning-soft` | `#FBF2DC` | Warning surface |
| `--danger` | `#9B2C20` | Error text |
| `--danger-soft` | `#F8E7E4` | Error surface |

### Dark

| Token | Value | Role |
|---|---|---|
| `--paper` | `#15130F` | Page base |
| `--surface` | `#1E1B16` | Panels, inputs, result areas |
| `--surface-2` | `#27231C` | Thumb wells, inset surfaces |
| `--ink` | `#F4EFE4` | Headings, body copy |
| `--ink-soft` | `#DDD5C7` | Secondary body copy |
| `--muted` | `#ADA393` | Secondary copy and metadata |
| `--line` | `#3A352D` | Rules and control borders |
| `--line-strong` | `#6E6454` | Hover and emphasized dividers, control borders |
| `--accent` | `#E8784E` | Primary buttons, active marker, focus ring |
| `--accent-strong` | `#F29B77` | Primary hover and pressed |
| `--accent-soft` | `#2C1B13` | Active option tint, drag tint |
| `--on-accent` | `#1C110A` | Text on accent |
| `--success` | `#7FC7A3` | Success state text |
| `--success-soft` | `#14251D` | Success state surface |
| `--warning` | `#E0B36A` | Caution notes |
| `--warning-soft` | `#2B2110` | Warning surface |
| `--danger` | `#F08A7C` | Error text |
| `--danger-soft` | `#2E1714` | Error surface |

Neutral tokens are excluded from the palette count. Core colors are paper, surface, and ink, with one accent. Legacy Tailwind utility colors are remapped to these tokens so older tool pages inherit the same palette in both themes.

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

- Warm paper in light mode and warm charcoal in dark mode: separates the product from generic SaaS tools and keeps long work sessions comfortable.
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
