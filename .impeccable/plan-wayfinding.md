# Wayfinding redesign: build plan (fork only, one drop)

Sources of truth: PRODUCT.md, .impeccable/surfaces/app.md (direction contract),
quality bar .impeccable/mocks/quality/wayfinding-{board,hero}.png, chosen sketch
.impeccable/mocks/decision/challenger-wayfinding.html. Mode Operate, code-led.

Rule for every step: stay mergeable with jimrandomh/faceclaw. New modules for
new behaviour; existing files only swap literals for tokens or call new helpers.
TDD where logic exists (npm test baseline: 1600 pass / 0 fail / 4 skip on
feat/thai-text-and-voice). Read impeccable reference/craft-floor.md before any
UI edit.

## A. Foundation (glasses)
1. app/ui/theme/wayfinding.ts: five-step ink ramp (BAND 255, PRIMARY 220,
   TEXT 170, PAST 110, RULE 60 on the 0..255 gray scale that maps to 16 lens
   levels), spacing scale, radius 0 (sign corners), arrow glyph set.
   Replace scattered literals (menu.ts MENU_BORDER_VALUE 72, listening-header
   TITLE_GRAY/STATUS_GRAY/LIT/UNLIT, chrome-layer, icon-grid) with tokens.
2. Shared draw helpers (app/ui/theme/sign.ts): signBand (lit fill, cut-out
   black text), pictogramTile, answerCard (label + gesture arrow + hint),
   signRow (name, state, last activity, right-aligned time, chevron).
3. Fonts: bundle Noto Sans + Noto Sans Thai (OFL) in app/fonts/ttf; new
   default UI font; keep Roboto selectable. Thai cluster rendering already on
   branch feat/thai-text-and-voice.
4. Density setting (glanceable / balanced / dense): one enum setting in its own
   module, mapped to font size + row height via metrics.ts helpers.

## B. Glasses shell
5. Idle: glance band at top edge (time, agent state, next reminder), rest clear.
6. Status/chrome (chrome-layer.ts): sign-band status line, app-switcher as
   signRows with attention marked by a lit tile.
7. Launcher: wayfinding list of destinations (pictogram tile + name + live
   state), most-used first; grid kept as an option (Settings > Customization >
   Launcher). Built: apps/launcher/launcher-list.ts, launcher-layout.ts,
   launcher-usage.ts.
8. Menus (menu.ts/menu-core.ts): signRow styling, chevrons, section bands.
9. Motion: subtle split-flap style band update only (display-list cost checked).

## C. Claude Code decision band
10. app/apps/terminal/claude-prompt.ts (pure, tested): detect Claude Code's
    selection prompt in the last screen rows ("Do you want to ..." + numbered
    options with the cursor), return question, command, options.
11. Render the band + up to 3 answer cards over the terminal view when a prompt
    is detected. Gestures are cursor-only (owner decision 2026-12-14): a
    swipe moves Claude's cursor (ArrowUp/ArrowDown), a tap sends Enter, so a
    stray swipe can never approve. Send keys through the existing terminal key
    path (terminal-keys.ts). Bell still raises attention.
12. Session list rows (session-list.ts): name, state (working/waiting/idle),
    last activity.

## D. Phone app (NativeScript)
13. app/app.css (+ app.ios.css untouched): signage tokens as CSS variables,
    light (yellow bands, white surfaces, black tiles) and dark (departures
    board: black panels, yellow type) via .ns-dark.
14. Settings pages (config-page.xml, main-page.xml): yellow section bands,
    signRow list items with black pictogram tiles and chevrons. XML edits
    limited to classes.

## E. Verify and finish
15. Toolchain in ~/Library/Android/sdk (JDK 21 at ~/.local/jdk/jdk-21, AVD
    faceclaw_pixel). Build with build.sh (build_paths.sh: JAVA_HOME,
    ANDROID_HOME), run in emulator, screenshot phone in light + dark, glasses
    preview frames via the phone preview / screen recording visualizer.
16. npm test, tsc --noEmit, npm run lint all clean vs baseline.
17. impeccable finish review (impeccable-finish-reviewer), DESIGN.md via
    impeccable-documenter, provenance for any raster.
