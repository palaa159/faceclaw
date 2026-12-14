---
version: 1
slug: "app"
primary_target: "app"
related_targets: []
---

# Surface brief: Faceclaw app (glasses UI + Android phone UI)

Scope: the whole Faceclaw app for the fork owner: the glasses shell (glance strip, launcher, status, menus, app windows; Claude Code via terminal mirroring first) and the Android phone app (settings first). Mode: Operate. Build: code-led.
Audience and job: one developer following and steering Claude Code on the lens, plus the assistant and reminders. Inputs on the glasses are only the microphone and the touchpad on each temple (swipe forward/back, tap, double tap, hold); every glasses screen must work with those alone. Phone and watch are extras, never required.
Constraints: stay mergeable with upstream (restyle through tokens, theme files and shared components; no structural rewrites); density is a user setting (glanceable, balanced, power-user dense); subtle motion; Thai and English first-class; Android only; phone follows the system light/dark theme.
Memorable moment: when Claude Code asks something, the lens shows one lit band with the question and its numbered answers; a swipe moves Claude's cursor and a tap confirms; nothing else competes.

## Direction contract

THESIS: Every screen is a decision point that shows only the choices ahead, the next one at monumental scale. Refuses the category default of a launcher grid plus menu stacks where every option weighs the same.

OWN-WORLD: International airport sign system. Glasses: black is clear glass; lit sign bands at the brightest of 16 green levels with black cut-out type; square pictogram tiles; edge-locked arrows; a strict five-step ink ramp (band, primary, text, past, rule). Phone: signage yellow #FFCC00 bands and fields, sign black #0B0B0B, panel #1A1A1A, surface gray #E6E6E6; black pictogram tiles with white icons; dark theme becomes a departures board. Type: Noto Sans + Noto Sans Thai (loopless), numbers bold and monumental; agent output in a mono face.

STORY: The owner glances and knows what the agent is doing, what it needs, and what comes next; answers with a swipe and a tap; never hunts through menus.

FIRST VIEWPORT: Glasses, Claude Code waiting: a full-width lit band across the top (pictogram tile, question in large black type, command and project beneath); the numbered answer cards below it, Claude's current choice lit (gestures are cursor-only, owner decision 2026-12-14: swipe moves Claude's cursor, tap sends Enter, so a stray swipe can never approve a command); then up to three ahead/behind rows (last result, last edit, next reminder) with right-aligned times. Idle: a single glance band (time, agent state, next reminder) at the top edge, the rest clear.

FORM: Wayfinding signage (catalog challenger wayfinding-cartography-signage-terminal-yellow-wayfinding), adopted over the assigned direction (list position 5, The Score) by the user. Raises kept: strict tonal ramp (from the exposure record), every state shows its evidence (from monochrome product), every row carries name, state, last activity (from character catalog). seed:8f9cf034f237c674

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
