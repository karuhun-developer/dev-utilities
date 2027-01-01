# Karuhun DevUtils design direction

Reading this as: a browser utility workbench for developers and office workers, in a warm technical worksheet style, with dial ENERGY 1 / RHYTHM 2 / MOTION 1.

## Idea

The product is a working desk, not a landing page. Files arrive, options are set, a result is written back. The interface should feel like a well-kept paper worksheet: warm stock, dark ink, ruled sections, and small index codes that tell you where a tool belongs.

The visual identity comes from three things:

1. A warm paper surface with dark ink, not the default cool grey dashboard.
2. Category index codes (`PDF`, `IMG`, `AV`, `TXT`, `DEV`, `KEY`, `QR`) used consistently in navigation and tool headers.
3. One burnt-orange accent reserved for the primary action, the current navigation marker, and focus rings.

## Palette

| Token | Value | Role |
|---|---|---|
| `--paper` | `#F4EFE4` | Page base |
| `--surface` | `#FFFDF8` | Panels, inputs, result areas |
| `--ink` | `#1D1B16` | Headings, body copy, dark feature band |
| `--muted` | `#625C50` | Secondary copy and metadata |
| `--line` | `#D6CCBA` | Rules and control borders |
| `--line-strong` | `#90846F` | Hover and emphasized dividers, control borders |
| `--accent` | `#A93416` | Primary buttons, active marker, focus ring |
| `--accent-strong` | `#86260E` | Primary hover and pressed |
| `--success` | `#256348` | Success state text and border |
| `--warning` | `#7A4B12` | Caution notes |
| `--danger` | `#9B2C20` | Error text and border |

Neutral tokens are excluded from the palette count. Core colors are paper, surface, and ink, with one accent. No gradients, glass, glows, or decorative patterns.

## Typography

- Interface: IBM Plex Sans Variable. It is a technical humanist face that stays readable in dense directories and long Indonesian or English labels.
- Codes, byte counts, page numbers, keyboard hints: IBM Plex Mono. It is used only where monospaced alignment helps scanning.
- Headings use sentence case. No wide-tracked uppercase eyebrows.

## Layout

- Desktop: compact top header (56px), left directory rail (284px), main worksheet with a 1120px measure.
- Tablet and mobile: the directory becomes an off-canvas drawer opened by a labeled Menu button. Escape closes it, and focus returns to the trigger.
- Home: one dark PDF workbench band as the focal point, followed by directory sections separated by whitespace and rules. Sections use lists and grids according to how the tools are scanned, not identical cards.
- Tool pages: one worksheet column. The first control is the file or text input, followed by settings, one primary action, then the result. The primary action is the only filled accent button on the page.

## Motion

Motion dial 1: hover, focus, progress, and disclosure states only. Transitions are 120ms and disabled under `prefers-reduced-motion: reduce`.

## Theme

The product ships one light theme. The paper metaphor and printable-document workflow are the reason, the same way a PDF page is white. A toggle that only works on the new shell would be a false choice, so none is shown.

## Decisions and reasons

- Paper background: separates the product from generic white SaaS tools and matches the document work.
- Dark PDF band: makes the new PDF suite the focal point without inventing statistics or marketing claims.
- Index codes instead of emoji: a stable, quiet label that survives search, mobile, and monochrome displays.
- No emoji in UI copy: removes decoration that competes with file names and status text.
- Flat panels with 1px rules: state belongs to text and controls, not floating shadows.
- 6 to 12px radii: controls are crisp; panels and drop zones are softer. Nothing is pill-shaped.
- Single accent: the filled action on each tool page and the current nav marker are the only places color shouts.
- Fixed light theme: the whole existing tool set is light; a half-working toggle would break consistency.
