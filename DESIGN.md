---
name: Faceclaw (Wayfinding)
description: An airport sign system for a see-through lens and its Android companion; the next decision is a lit band, everything else steps down a fixed ink ramp.
colors:
  lens-band: "#FFFFFF"
  lens-primary: "#E0E0E0"
  lens-text: "#B0B0B0"
  lens-past: "#707070"
  lens-rule: "#404040"
  lens-wash: "#101010"
  lens-cut-out: "#010101"
  sign-yellow: "#FFCC00"
  sign-yellow-mark: "#E6B800"
  sign-black: "#0B0B0B"
  sign-panel: "#1A1A1A"
  sign-rule-dark: "#2E2E2E"
  sign-muted: "#5A5A5A"
  sign-muted-dark: "#A6A6A6"
  sign-rule: "#C8C8C8"
  sign-surface: "#E6E6E6"
  sign-white: "#FFFFFF"
typography:
  lens-body:
    fontFamily: "Noto Sans, Noto Sans Thai"
    fontSize: "14px"
    fontWeight: 400
  lens-display:
    fontFamily: "Noto Sans, Noto Sans Thai"
    fontSize: "grown from lens-body until line height >= 20px"
    fontWeight: 400
  lens-large:
    fontFamily: "Noto Sans, Noto Sans Thai"
    fontSize: "grown from lens-body until line height >= 26px"
    fontWeight: 400
  lens-mono:
    fontFamily: "Terminus (bitmap)"
    fontSize: "12px"
  phone-headline:
    fontFamily: "Noto Sans"
    fontSize: "34"
    fontWeight: 700
    letterSpacing: "-0.01"
  phone-title:
    fontFamily: "Noto Sans"
    fontWeight: 700
  phone-body:
    fontFamily: "Noto Sans"
    fontWeight: 400
rounded:
  sign-lens: "2px"
  sign-phone: "3"
spacing:
  card-gap: "2px"
  tile-inset: "2px"
  band-y: "8px"
  stack: "8px"
  tile-gap: "10px"
  band-x: "12px"
components:
  lens-decision-band:
    backgroundColor: "{colors.lens-band}"
    textColor: "{colors.lens-cut-out}"
    typography: "{typography.lens-display}"
    rounded: "{rounded.sign-lens}"
    padding: "8px 12px"
  lens-answer-card:
    textColor: "{colors.lens-primary}"
    typography: "{typography.lens-body}"
  lens-answer-card-selected:
    textColor: "{colors.lens-band}"
    typography: "{typography.lens-body}"
  lens-waiting-tag:
    backgroundColor: "{colors.lens-band}"
    textColor: "{colors.lens-cut-out}"
    rounded: "{rounded.sign-lens}"
    padding: "0 4px"
  lens-glance-band:
    backgroundColor: "{colors.lens-band}"
    textColor: "{colors.lens-cut-out}"
    typography: "{typography.lens-large}"
    rounded: "{rounded.sign-lens}"
    padding: "8px 12px"
  lens-menu-selection:
    backgroundColor: "{colors.lens-wash}"
    rounded: "{rounded.sign-lens}"
  phone-button-primary:
    backgroundColor: "{colors.sign-black}"
    textColor: "{colors.sign-yellow}"
    typography: "{typography.phone-title}"
    rounded: "{rounded.sign-phone}"
  phone-button-primary-dark:
    backgroundColor: "{colors.sign-yellow}"
    textColor: "{colors.sign-black}"
    rounded: "{rounded.sign-phone}"
  phone-section-band:
    backgroundColor: "{colors.sign-yellow}"
    textColor: "{colors.sign-black}"
    typography: "{typography.phone-title}"
    rounded: "{rounded.sign-phone}"
    padding: "6 12"
  phone-segment:
    backgroundColor: "{colors.sign-surface}"
    textColor: "{colors.sign-black}"
    rounded: "{rounded.sign-phone}"
  phone-segment-selected:
    backgroundColor: "{colors.sign-black}"
    textColor: "{colors.sign-yellow}"
    rounded: "{rounded.sign-phone}"
  phone-segment-selected-dark:
    backgroundColor: "{colors.sign-yellow}"
    textColor: "{colors.sign-black}"
  phone-touchpad:
    backgroundColor: "{colors.sign-yellow}"
    textColor: "{colors.sign-black}"
    rounded: "{rounded.sign-phone}"
  phone-touchpad-dark:
    backgroundColor: "{colors.sign-panel}"
    textColor: "{colors.sign-yellow}"
  phone-app-bar:
    backgroundColor: "{colors.sign-black}"
    textColor: "{colors.sign-yellow}"
    typography: "{typography.phone-title}"
---

# Design System: Faceclaw (Wayfinding)

## Overview

**Creative North Star: "Wayfinding"**

An international airport sign system. Every screen is a decision point: the one thing that needs you is a lit sign band with black type cut out of it, and everything else steps down a fixed ink ramp. On the glasses black is clear glass, so light is the only ink and every lit pixel is a cost. On the phone the same signs become signage yellow on sign black; the dark theme is a departures board.

The system lives in two places. Glasses tokens are gray8 values in `app/ui/theme/wayfinding.ts` (pure TS, imported by painters and tests); density in `app/ui/theme/density.ts`. Phone tokens are written-out hex in `app/phone-ui/wayfinding.css`, imported last by `app.css`. Restyle through these files and shared components; the fork must stay mergeable with upstream.

**Key Characteristics:**
- One lit band per view, for the decision or the glance; nothing else is filled at band brightness except tiles and tags that point at it.
- A five-step ink ramp is the whole glasses palette.
- Nearly square sign corners (2px lens, 3 phone).
- Flat: no shadows, no elevation, on either device.
- Noto Sans everywhere, Thai and English equally; agent output in a mono face.

## Colors

Glasses: five inks of one light. Phone: signage yellow, sign black, and a grey scale between.

### Glasses physics (read before touching any glasses pixel)
- The lens shows 16 levels: a gray8 value lands at `value >> 4` (selection boxes round as `(n + 8) >> 4`). Values in the frontmatter are gray8 written as hex; the lens renders them as green levels.
- Black is see-through. There is no dark ink; contrast is made by light alone.
- Value 0 is transparent on color-key surfaces (shell and frame images composited by key). Intentional black on a lit band is therefore **Cut-Out (1)**, the darkest opaque shade. Keep it in sync with `SHELL_OPAQUE_BLACK` (`ui/shell/geometry.ts`) and `COLOR_KEY_BLACK` (`graphics/image.ts`).

### Primary
- **Band** (lens-band, 255 / level 15): sign bands, pictogram marks, lit tiles and tags; the one thing that needs you. Also the focused selection arrow and the selected answer's label.
- **Signage Yellow** (sign-yellow): phone bands, section headings, primary action type, the touchpad field, app bar type, the selected choice on the dark board.

### Neutral (glasses ramp)
- **Primary** (lens-primary, 224 / level 14): the current choice and primary text; unselected answer labels, menu row text, event times.
- **Text** (lens-text, 176 / level 11): ordinary text; decision detail lines (the command), event titles.
- **Past** (lens-past, 112 / level 7): what already happened and secondary details; decision title, unselected answer numbers, unfocused selection arrow, scrollbar thumb.
- **Rule** (lens-rule, 64 / level 4): rules, tracks, outlines; answer-tile outlines, the selection box stroke, and disabled row text (`DISABLED_INK`).
- **Wash** (lens-wash, 16 / level 1): the lowest visible level; the focused selection's fill and the scrollbar track.
- **Cut-Out** (lens-cut-out, 1): black type and tiles cut out of a lit band.

### Neutral (phone)
- **Sign Black** (sign-black): type on yellow, pictogram tiles, the light theme's ink, the dark theme's page.
- **Board Panel** (sign-panel): dark panels, control tiles and the touchpad on the board.
- **Surface Gray** (sign-surface): light quiet controls (pickers, segments, badges); dark theme body text.
- **Rule** (sign-rule) / **Board Rule** (sign-rule-dark): separators and card edges, light / dark.
- **Muted** (sign-muted) / **Board Muted** (sign-muted-dark): secondary text, light / dark.
- **Yellow Mark** (sign-yellow-mark): a mark on a yellow field (ring-pad strips); the lit slider/switch track on the board.
- **Sign White** (sign-white): light theme page and card backgrounds.

### Named Rules
**The Ramp Is the Palette Rule.** Nothing on the glasses uses a shade outside `INK`, `CUT_OUT`, `SELECTION_WASH`. Import the token; never write a raw gray.

**The Cut-Out Is One Rule.** Black drawn on purpose is `CUT_OUT` (1), never 0. Zero means "show the world through here".

**The Written-Out Hex Rule.** Phone colours are literal hex from the token list in `wayfinding.css`'s header. NativeScript here does not resolve CSS custom properties on every view (the ActionBar among them), so `var(--...)` is not used.

## Typography

**Display Font:** Noto Sans (Android draws Thai from system Noto Sans Thai, loopless)
**Body Font:** Noto Sans Regular, Medium at Glanceable density
**Label/Mono Font:** Terminus bitmap (12px) for terminal / agent output

**Character:** One sign face across both scripts and both devices; size and lightness, not family, carry hierarchy.

### Hierarchy (glasses)
- **Large** (line height >= 26px, grown from the UI size): the glance band's time.
- **Display** (medium role, line height >= 20px): the decision question and its pictogram mark.
- **Body** (14px default; 12px on RayNeo iO): rows, answers, details, tags. Noto Sans's line box is 1.36em to fit Thai and Vietnamese marks, so 14px keeps lines within `SMALL_FONT_MAX_LINE_HEIGHT` (21px), Roboto-at-16px's footprint. Medium and large derive from the small selection, so roles never mix faces.
- **Mono** (Terminus 12, cell 6x12): terminal content.

### Hierarchy (phone)
- **Headline** (Bold, 34, -0.01 tracking): `.h1`.
- **Title** (Bold): app bar title, `.h2`, primary buttons, form labels, touchpad focus text.
- **Body** (Regular): page default.

### Density
`display.density`, default Balanced. It moves the UI font and the decision's detail lines; row heights follow the font (`ui/metrics.ts`).
- **Glanceable:** +4px, Medium weight, 1 detail line.
- **Balanced:** +0px, Regular, 2 detail lines.
- **Dense:** -2px, Regular, 4 detail lines.
Sizes step down to the largest the face allows (min 6); bitmap faces are untouched.

### Named Rules
**The Never Unseen Rule.** A decision always shows at least one line of the command, whatever the density or space.

## Layout

Glasses: 640x480 coordinate space, stacked top-down. Bands span the width (decision) or the padded width (glance). Spacing tokens: band padding 12 horizontal / 8 vertical; 10 between a tile and its text; 8 between stacked bands, headings and card groups; 2 between answer cards; tiles inset 2 inside a card. Long text is truncated with an ellipsis ("…", or "..." if the face lacks it), never wrapped, in rows, tags and bands. When space runs short, detail lines drop last-first; the band, title, one detail line and the cards stay.

Phone: NativeScript pages following the system light/dark theme. Rules are scoped under `.ns-root` (dark: `.ns-dark.ns-root`) because `app.css`'s own rules follow its `@import`s and would otherwise win; `wayfinding.css` is imported last and restyles the stock look without editing it.

## Elevation & Depth

None. Both devices are flat. On the glasses depth would cost light and selection boxes max-blend; on the phone `android-elevation: 0` is set on primary buttons and control tiles. Prominence comes from brightness (glasses) and yellow/black inversion (phone).

### Named Rules
**The Max-Blend Rule.** A menu selection box is drawn over its already-painted row and its fill max-blends with the pixels beneath. A bright fill would erase the row's text, so a selected row can never be a filled band: it gets the Wash fill, a Rule outline, and a lit arrow.

## Shapes

Nearly square sign panels: radius 2 on the lens (`SIGN_RADIUS`), 3 on the phone. Square pictogram tiles: a tile is as tall as the text line it sits beside (band) or the card minus 2px inset each side (answers). The selection arrow "›" is drawn as two side-by-side line strokes (depth 4, height up to 8, inset 3), not a font glyph, edge-locked at the left of the row.

## Components

### Decision Band (glasses signature)
The Claude Code permission prompt takes the whole view. `app/apps/terminal/decision-band.ts`.
- **Band:** full width at y 8, Band fill, height = display line + 16. A Cut-Out tile at its left end holds the mark lit in Band; the question in Display, Cut-Out, beside it, truncated.
- **Heading:** title in Past, then 1-4 detail lines (density) in Text.
- **Answer cards:** body-row height, 2 apart. The number sits on a square tile: Band fill with Cut-Out number when Claude's cursor is on it, Rule outline with Past number otherwise. Label in Band when selected, Primary otherwise.
- **Behavior:** gestures drive Claude Code's own cursor (scroll up/down send ArrowUp/ArrowDown, tap sends Enter); the cards show the answer Claude has selected, read back off the screen. A stray swipe never approves.

### Waiting Tag
`app/apps/terminal/session-list.ts`. A lit Band tile at the row's right end, one line tall, 4px side padding, "Waiting" in Cut-Out; the label truncates 6px before it. The only filled element in the session list.

### Glance Band (Next up)
`app/apps/glanceboard/widgets/next-up.ts`. A padded-width Band with the time in Large, Cut-Out, left; "Claude" and its state ("N waiting" / "Working" / "Idle") in small Cut-Out, right-aligned, 10 apart. Below at 8: the next event, time in Primary then title in Text; omitted when there is none or no room.

### Menu Selection
`app/graphics/menu-highlight-list.ts`, `app/ui/menu-core.ts`. Rounded box (SIGN_RADIUS) with Wash fill (0 when unfocused), Rule stroke, and the "›" arrow in Band when focused, Past when not. Slides from the previous row (animated via the display list). Selected row text is Band; disabled text is Rule. Scrollbar: 3px, Wash track, Past thumb.

### Launcher List (glasses)
`app/apps/launcher/launcher-list.ts`, the default launcher layout (Settings > Customization > Launcher: List or Grid). One row per app or folder: pictogram tile (5/8 of the grid's icon size), name in Text (Primary when selected and focused), and the live state right-aligned: a lit Waiting tag when the app's window asks for attention, "Open" in Past when it has a window, a folder's app count in Past plus a chevron. Most-used first (launch counts in `launcher.usage`), ties alphabetical; the cursor follows the destination, not the index, when a launch reorders rows. Built for the temple touchpads alone: swipe moves one row, tap opens (one tap to any app, where the grid takes two), double tap backs out of a folder, then to the sidebar. A folder opens in place under its name in Past over a Rule line.

### Buttons (phone)
- **Shape:** sign corners (3), no elevation.
- **Primary:** Sign Black with Signage Yellow Bold type; on the board, Yellow with Sign Black.
- **Other buttons:** stock styling with sign corners.

### Cards / Containers (phone)
- **Pairing/permission rows:** flat, radius 3; White with Rule edge (light), Board Panel with Board Rule edge (dark). Selected: 2px edge in Sign Black (light) or Yellow (dark).
- **Badges:** Surface Gray with Sign Black type; on the board, Sign Black with Yellow.

### Inputs / Fields (phone settings)
Rows on rules (Rule / Board Rule bottom border); values and hints Muted. Picker buttons and segments are Surface Gray (Board Panel on dark); the chosen segment inverts to Sign Black + Yellow (Yellow + Sign Black on dark). Switch/slider: thumb Sign Black, track Yellow; on the board, thumb Yellow, track Yellow Mark.

### Navigation (phone)
App bar is the board's header in both themes: Sign Black with Yellow Bold title and items, status text Surface Gray. (A yellow bar would hide the system's white overflow icon.)

### Touchpad and Glasses Controls (phone)
Touchpad: a Yellow sign field, radius 3, Bold Sign Black focus text, Muted hints; on the board a Board Panel with Board Rule edge and Yellow type. Control icon buttons are pictogram tiles: Sign Black (Board Panel on dark) with Yellow icon tint.

## Do's and Don'ts

### Do:
- **Do** reserve the Band fill for the one thing that needs the user: the decision band, the glance band, a waiting tag, the selected answer tile.
- **Do** draw intentional black as `CUT_OUT` (1) and import every glasses shade from `wayfinding.ts`.
- **Do** show selection on glasses rows as Wash + Rule outline + lit arrow, and on answer cards as a lit number tile.
- **Do** truncate with an ellipsis; never wrap rows, tags or bands.
- **Do** scope phone rules under `.ns-root` / `.ns-dark.ns-root` in `wayfinding.css` and write colours out as hex from its token list.
- **Do** check both scripts (Thai and English) and all three densities when adding glasses text.

### Don't:
- **Don't** fill a menu's selected row brighter than Wash; the box max-blends and erases the row.
- **Don't** use 0 for black on a lit band; it punches a hole to the world on color-key surfaces.
- **Don't** add shadows or elevation on either device.
- **Don't** use CSS custom properties for phone colours; they do not resolve on every NativeScript view.
- **Don't** let a gesture answer a prompt outright; gestures move Claude's cursor, a tap confirms.

### Known gaps (built system vs. direction contract)
- No split-flap (departures-board) motion; the only motion is the selection slide.
- The ahead/behind rows under the decision band (last result, last edit, next reminder) are not built.
- Glasses visuals were verified with node renders (Terminus stand-in for the UI font), not on device.
