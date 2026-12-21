# FrontBuddy design tokens

Extracted from the canvas foundations board (`source/Main.dc.html`) and the shared CSS that
every artboard carries in its `<helmet><style>`. The **CSS variables in the artboards are
authoritative**. Where the foundations swatches disagree with the CSS, the CSS wins (see the
dark `--tint` note below).

Design principles (from the board):
1. **Quiet by default**: neutral surfaces, colour only where it means something.
2. **Urgent is loud**: red with a pulse is used *only* for "Urgent".
3. **Dense where people work**: lists at 14 px. Settings screens are roomy.

Components map to **PrimeNG** (the board labels them `p-…`), so implement with a PrimeNG theme
preset built from these tokens. Don't hand-roll look-alikes.

## Colour

Light is the primary theme. Dark mode is applied with the `.fb-dark` class.

| Token | Role | Light | Dark |
|---|---|---|---|
| `--bg` | App background | `#F7F9FA` | `#0B1116` |
| `--surface` | Cards, panels | `#FFFFFF` | `#111920` |
| `--surface-2` | Hover, inputs, subtle fill | `#F3F6F8` | `#162029` |
| `--surface-3` | Deeper fill | `#EBEFF3` | `#1D2832` |
| `--border` | Default border | `#E5EAEF` | `#202C37` |
| `--border-strong` | Inputs, secondary buttons | `#D4DBE2` | `#2C3A47` |
| `--text` | Primary text | `#17212B` | `#E6EDF2` |
| `--text-2` | Muted text | `#5F6B79` | `#9DABB8` |
| `--text-3` | Disabled, placeholder | `#8E99A5` | `#6E7C8A` |
| `--primary` | Brand (icons, accents) | `#0E9F8E` | `#2EC4B0` |
| `--primary-strong` | **Buttons**, links, selected text (AA with white) | `#0A7D6F` | `#27B8A5` |
| `--on-primary` | Text on primary | `#FFFFFF` | `#03201C` |
| `--tint` | Selected row/nav ("mint") | `#E6F6F3` | `rgba(46,196,176,.12)` |
| `--tint-2` | Stronger mint | `#C9EBE4` | `rgba(46,196,176,.28)` |
| `--glass` | Top bar, action dock (with blur) | `rgba(255,255,255,.74)` | `rgba(17,25,32,.72)` |
| `--overlay` | Dialog backdrop | `rgba(23,33,43,.34)` | `rgba(0,0,0,.55)` |

Dark `--tint`: the foundations swatch shows `#13302E` (and `--tint-2` `#1A4943`), but the CSS
uses the rgba values above. Use the rgba values.

### Status colours

Each status has a solid colour, a `-bg` fill and an `-fg` text colour. Always colour **plus
text**, never colour alone.

| Status | Token | Light solid / bg / fg | Dark solid / bg / fg |
|---|---|---|---|
| New | `--blue` | `#2F7BEA` / `#EAF2FE` / `#1C5BC2` | `#5B9BFF` / `rgba(91,155,255,.15)` / `#9CC2FF` |
| Confirmed | `--green` | `#2E9E57` / `#E6F5EB` / `#1D743B` | `#4CC481` / `rgba(76,196,129,.15)` / `#8CDDAE` |
| Alternative proposed, test mode | `--amber` | `#E39B17` / `#FDF1DB` / `#875405` | `#F0AA32` / `rgba(240,170,50,.15)` / `#F5C875` |
| Declined | `--red` | `#C9524B` / `#FBECEA` / `#A13A34` | `#E6645C` / `rgba(230,100,92,.15)` / `#F4A7A1` |
| Cancelled | `--gray` | `#9AA4AE` / `#EEF1F4` / `#56616D` | `#7D8A97` / `rgba(150,165,180,.14)` / `#B0BBC6` |
| Needs human | `--coral` | `#F2754E` / `#FFECE5` / `#AD421D` | `#FF805A` / `rgba(255,128,90,.16)` / `#FFB196` |
| **Urgent** (pulse) | `--urgent` | `#DC2626` / `#FDE6E6` / `#B41B1B` | `#E53E3E` / `rgba(239,68,68,.16)` / `#FFA3A3` |

Solid danger button: `#B83A33` with white text.

### Message bubbles

There are four authors that must never be confused. The patient's messages are on the left;
the bot's and the clinic's are on the right, as the clinic sees them in Telegram.

| Author | Token | Light | Dark |
|---|---|---|---|
| Patient | `--b-patient` | `#F0F3F6` | `#1A252F` |
| Bot (AI badge, "N sources") | `--b-ai` | `#E2F4F0` | `rgba(46,196,176,.14)` |
| Clinic staff | `--b-staff` / `--on-staff` | `#1F2B37` / `#F3F6F9` | `#DDE6EC` / `#0F1820` |
| Fixed template | Labelled "Template · sent verbatim, without AI" | (see `Main.dc.html`) | |

## Typography

**Inter** (full Cyrillic) for the UI, plus **JetBrains Mono** (400/500) for tokens and IDs.
Base `14px / 1.45`, `font-feature-settings: "cv11"`, antialiased. Ukrainian strings run
20–30% longer: headings must wrap and buttons must never truncate.

| Style | Size / line height | Weight | Use |
|---|---|---|---|
| Display | 40 / 44 | 650 | Sign-in, success screens |
| H1 | 24 / 30 | 650 | Page title |
| H2 | 16 / 22 | 600 | Section header |
| H3 | 14 / 20 | 600 | List title |
| Body | 14 / 20 | 400 | Lists, forms |
| Small | 13 / 18 | 400 | Help text, meta |
| Eyebrow | 11.5, caps, `letter-spacing: .06em` | 600 | Panel labels |
| Numerals | `font-variant-numeric: tabular-nums` | | Prices, times, dates (`1 200 ₴`, `09:30–12:00`, `27.10.2026`) |

Headings use negative tracking (about `-0.02em` to `-0.03em`).

## Spacing

The grid is 4 px. The scale is `4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48 · 64`. Dense lists use
12/16 padding; settings screens use 24/32.

## Radius

| Value | Use |
|---|---|
| 8 | Chips, small buttons |
| 10 | Inputs, medium buttons, icon buttons |
| 12 | Large buttons |
| 14 | Cards |
| 18 | Dialogs |
| 999 (pill) | Tags, status pills, counters |

## Elevation

| Token | Value | Use |
|---|---|---|
| `--shadow-sm` | `0 1px 2px rgba(16,24,32,.05)` | Cards, rows |
| `--shadow` | `0 1px 2px rgba(16,24,32,.04), 0 6px 16px -6px rgba(16,24,32,.10)` | Menus |
| `--shadow-pop` | `0 2px 6px rgba(16,24,32,.05), 0 24px 48px -16px rgba(16,24,32,.22)` | Drawers, dialogs |
| glass | `--glass` + `backdrop-filter: saturate(1.5) blur(14px)` | Top bar and floating action dock only |

In dark mode, `--shadow-sm` is `none` and the shadows deepen (see the `.fb-dark` block in any
artboard).

## Components (sizes)

- **Buttons** (`p-button`): heights lg 46 / md 36 / sm 30, radius 12 / 10 / 8. Variants:
  primary (`--primary-strong`), secondary, ghost, danger (outline) and danger-solid.
  - One primary action per screen. Destructive actions always ask for confirmation.
  - Icon buttons are 36 px and always have an `aria-label`.
- **Inputs** (`p-inputText`, `p-select`, `p-datepicker`, `p-chips`, `p-toggleswitch`):
  min-height 38, radius 10, `--border-strong` border, focus ring `0 0 0 3px var(--tint)`.
  - Labels always sit above the field. Errors go below it, in plain language.
- **Tags** (`p-tag`, `p-chip`): 22 / 24 px pills with a leading dot, 12 px / 500.
- **Rows:** table rows are 56 px, hover `--surface-2`. The selected list row is mint with a 3 px
  left rail.
- **Dialogs** (`p-dialog`): radius 18, header/body/footer. Width 560 (form) or 720 (with
  preview).
- **Side panel** (`p-drawer`): 400 px wide.
- **Others:** `p-table`, `p-toast`, `p-fileupload`, and `p-stepper` (CSV import: File → Columns →
  Review).
- **Icons:** outline, 24 grid, stroke 1.75, drawn at 16/14 px. Lucide/PrimeIcons compatible.
