---
version: alpha
name: CrossOver
description: Calm, light system for a function-graphing study tool.
---

# CrossOver

## Overview

CrossOver is a sheet of graph paper: pale paper, a thin grid, dark ink, and a single indigo accent. The interface exists for the curves; every other element — borders, captions, buttons — is deliberately muted.

**Character:** calm, precise, editorial. Not a dashboard, not a game, not neon.
**Audience:** students and teachers on laptops, sometimes projected in a classroom.
**Principles:**

1. The graph is the main object; chrome never competes with the curves.
2. One accent (indigo), used only for focus, selection, and the single primary action.
3. Depth comes from borders and tonal layers, not shadows.
4. Formulas are set in a math typeface; interface text stays in a neutral grotesk.
5. Curve colors are data semantics and are never reused in the UI.

### What we do not carry over from the reference

The sidebar, KPI cards, metric badges, tab bars, donut chart, area fill under the line, dark theme, neon and acid accents, and dashboard density. We take the palette, typography, spacing, radii, and shape language — not the scenarios.

## Colors

Three tonal neutrals, ink, one accent, and a separate data palette.

- **Neutral (paper):** page `#0F172A`, surface `#1E293B`, borders `#334155` — hierarchy without shadows.
- **Ink:** primary text `#F8FAFC` (≈14.7:1 on dark), secondary `#CBD5E1`, muted `#94A3B8` (≈6.8:1).
- **Primary (accent):** indigo `#5B5BD6` (white text on it ≈5.4:1), hover `#4B4BC4`, soft `rgba(91, 91, 214, 0.12)`, border `rgba(91, 91, 214, 0.35)`, focus halo `rgba(91, 91, 214, 0.28)`.
- **Tertiary (curves):** bright, high-contrast palette — cyan `#00B4D8` (≈4.8:1 on dark), yellow `#E5C52B` (≈4.1:1), acid green `#39FF14` (≈4.6:1). Curves, legend dots, and tooltip rows only; never text or buttons.
- **Error:** `#B91C1C` on `rgba(185, 28, 28, 0.12)`.
- **Chart:** grid `#1E293B`, axes `#334155`, labels `#64748B`, crosshair `rgba(248, 250, 252, 0.28)`, graph line `#22D3EE` (bright cyan from reference, used for the main graph line and accent points).
- **Inverse:** tooltip `#1E293B`, text `#F8FAFC`, secondary text `#94A3B8`.

```yaml
colors:
  page: "#0F172A"
  surface: "#1E293B"
  surface-subtle: "#1E293B"
  surface-hover: "#2D3748"
  surface-translucent: "rgb(30 41 59 / 0.94)"
  border: "#334155"
  border-strong: "#475569"
  text: "#F8FAFC"
  text-secondary: "#CBD5E1"
  text-muted: "#94A3B8"
  text-on-accent: "#FFFFFF"
  accent: "#5B5BD6"
  accent-hover: "#4B4BC4"
  accent-soft: "rgba(91, 91, 214, 0.12)"
  accent-border: "rgba(91, 91, 214, 0.35)"
  focus-halo: "rgba(91, 91, 214, 0.28)"
  curve-1: "#00B4D8"
  curve-2: "#E5C52B"
  curve-3: "#39FF14"
  error: "#B91C1C"
  error-soft: "rgba(185, 28, 28, 0.12)"
  chart-grid: "#1E293B"
  chart-axis: "#334155"
  chart-label: "#64748B"
  chart-crosshair: "rgba(248, 250, 252, 0.28)"
  graph-line: "#22D3EE"
  tooltip-surface: "#1E293B"
  tooltip-text: "#F8FAFC"
  tooltip-muted: "#94A3B8"
```

## Typography

One family: **IBM Plex Sans**, self-hosted with Latin and Cyrillic subsets (SIL OFL 1.1). It carries the interface, formulas, quick-key symbols, expressions in the tooltip, and chart labels. A second typeface would only add noise.

- Interface weights: 400 and 600 only; 500 is reserved for labels and numbers.
- Formulas and key symbols use the same family at a larger size; never introduce a second typeface.
- All changing numbers use tabular figures.
- Chart labels stay in IBM Plex Sans at 11px, the same family as the rest of the interface.

```yaml
typography:
  heading:
    fontFamily: "IBM Plex Sans Variable, 'IBM Plex Sans', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: -0.01em
  title:
    fontFamily: "IBM Plex Sans Variable, 'IBM Plex Sans', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.35
  body:
    fontFamily: "IBM Plex Sans Variable, 'IBM Plex Sans', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: "IBM Plex Sans Variable, 'IBM Plex Sans', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "IBM Plex Sans Variable, 'IBM Plex Sans', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.3
  caption:
    fontFamily: "IBM Plex Sans Variable, 'IBM Plex Sans', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.4
  chart-label:
    fontFamily: "IBM Plex Sans Variable, 'IBM Plex Sans', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"
    fontSize: 11px
    fontWeight: 400
    lineHeight: 1
  formula:
    fontFamily: "IBM Plex Sans Variable, 'IBM Plex Sans', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.35
  formula-sm:
    fontFamily: "IBM Plex Sans Variable, 'IBM Plex Sans', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.2
  tooltip:
    fontFamily: "IBM Plex Sans Variable, 'IBM Plex Sans', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.45
    fontFeature: "tnum"
  number:
    fontFamily: "IBM Plex Sans Variable, 'IBM Plex Sans', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.2
    fontFeature: "tnum"
```

## Layout

A single centered column, max 1040px. Rhythm is a 8px scale: 4/8/12/16/20/24. The input panel is separated from the graph by one 12px gap; the graph takes all remaining height with a 300px floor. On phones the column stays, controls get bigger, page padding drops to 12px.

```yaml
spacing:
  base: 8px
  xxs: 2px
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 20px
  xxl: 24px
  page: 20px
  page-mobile: 12px
  gutter: 12px
  control-height: 36px
  key-height: 32px
  row-height: 40px
  graph-min-height: 300px
```

## Elevation & Depth

Depth is flat. Hierarchy comes from three tonal layers (page → surface → subtle fill) and 1px borders. Cards have no shadow. The only shadow belongs to the tooltip: `0 6px 18px rgba(17, 24, 39, 0.18)`. Focus is a halo, not a shadow: `0 0 0 3px {colors.focus-halo}`. Inside the chart there are no shadows and no gradients.

## Shapes

Radii are calm and consistent: keys and buttons 8px, rows 10px, panels and the graph 14px, chips and pills fully round, legend dots are circles. Sharp and round corners are never mixed on one screen.

```yaml
rounded:
  none: "0px"
  sm: "8px"
  md: "10px"
  lg: "14px"
  full: "9999px"
```

## Components

**Function row.** Transparent border; the active row uses `1px {colors.border-strong}` on `{colors.surface-hover}`; focus adds the halo. Errors are `{colors.error}` text under the field while the row itself stays calm.

**Buttons.** The reset action is ghost: `1px {colors.border}`; quick keys are subtle-filled with a border and turn `{colors.accent-soft}` on hover. Accent fill is allowed for at most one element per screen.

**Example chips.** Transparent background, dashed `{colors.border-strong}` border, fully round.

**Empty-graph hint.** A translucent white pill above the X axis; it never covers axis labels.

**Tooltip.** Inverse surface, no border, the single shadow in the system; the active row is fully opaque, inactive rows sit at 55%.

```yaml
components:
  page:
    backgroundColor: "{colors.page}"
  panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "{spacing.lg}"
  function-row:
    rounded: "{rounded.md}"
    padding: "{spacing.sm}"
  function-row-active:
    backgroundColor: "{colors.surface-hover}"
  formula-input:
    textColor: "{colors.text}"
    typography: "{typography.formula}"
    height: "{spacing.control-height}"
  ghost-button:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.sm}"
    padding: "8px 14px"
    height: "{spacing.control-height}"
  ghost-button-hover:
    backgroundColor: "{colors.surface-hover}"
  quick-key:
    backgroundColor: "{colors.surface-subtle}"
    textColor: "{colors.text}"
    typography: "{typography.formula-sm}"
    rounded: "{rounded.sm}"
    padding: "6px 10px"
    height: "{spacing.key-height}"
  quick-key-hover:
    backgroundColor: "{colors.accent-soft}"
  example-chip:
    backgroundColor: "transparent"
    textColor: "{colors.text-secondary}"
    rounded: "{rounded.full}"
    padding: "4px 11px"
  graph-card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
  tooltip:
    backgroundColor: "{colors.tooltip-surface}"
    textColor: "{colors.tooltip-text}"
    rounded: "{rounded.sm}"
    padding: "7px 10px"
    typography: "{typography.tooltip}"
  hint-pill:
    backgroundColor: "{colors.surface-translucent}"
    textColor: "{colors.text-muted}"
    rounded: "{rounded.md}"
    padding: "9px 14px"
  error-text:
    textColor: "{colors.error}"
    typography: "{typography.caption}"
```

## Do's and Don'ts

- **Do** keep the graph the loudest element: grid and axes use `{colors.chart-grid}` and `{colors.chart-axis}` and never outshine the curves.
- **Do** use the accent only for focus, the selected row, and one primary action.
- **Do** distinguish curves by color **and** label: the row dot and the expression in the tooltip are mandatory.
- **Do** keep contrast: text at least 4.5:1, interactive borders and curve lines at least 3:1.
- **Do** set formulas and key symbols in `{typography.formula}` — the same family, just larger.
- **Do** write all interface copy in English; short, imperative, no exclamation marks.
- **Don't** paint curves with the accent or reuse curve colors in buttons and text.
- **Don't** add shadows to cards — borders only.
- **Don't** place text directly on the grid; use the `{colors.surface-translucent}` pill.
- **Don't** use more than two interface weights per screen (400 and 600; 500 is for labels and numbers).
- **Don't** set headings or body copy in uppercase.
- **Don't** animate longer than 150ms or use springs and bounce; color and opacity only.
- **Don't** mix radii: keys 8, rows 10, panels 14, chips fully round.
- **Don't** carry over the sidebar, KPI cards, tabs, donut chart, area fill, or dark theme from the reference.
