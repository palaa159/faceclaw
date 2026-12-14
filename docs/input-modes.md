# Even G2 input modes

Every way a person can give input to Faceclaw on Even G2 glasses, from the
physical gesture down to the bytes on the wire, and how Faceclaw maps each one
today. It closes with design rules for building UI on top of these inputs.

Scope: the G2 glasses (two temple touchpads and the microphones) plus the
Android phone app. The R1 ring and the watch remotes are out of scope and only
mentioned where they share code paths with the temples.

Status markers:

- **Confirmed (code)**: Faceclaw decodes or handles it today; file named.
- **Confirmed (docs)**: stated by Even Realities' own docs or SDK.
- **Community**: reverse-engineered by third parties, not checked here.
- **Unverified**: inferred, not yet tested on glasses.

## 1. Summary

| Input | Gesture / signal | Reaches Faceclaw as | Status |
| --- | --- | --- | --- |
| Temple touchpad (L or R) | single tap | `click` | Confirmed (code, docs) |
| Temple touchpad | double tap | `double-click`, or `display-wake` when the screen is dark | Confirmed (code, docs) |
| Temple touchpad | swipe forward / back | `scroll-up` / `scroll-down` | Confirmed (code, docs) |
| Temple touchpad | press and hold | `long-press`, then `long-press-release` | Confirmed (code); needs the CFW |
| Temple touchpad | tap, then hold | `short-then-long-press` (context menu) | Confirmed (code, docs); firmware 2.2.9+ |
| Head (IMU) | tilt up past the angle | `display-wake` (head-up) | Confirmed (code); needs the CFW |
| Head (IMU) | tilt back down | `HEAD_DOWN_EVENT` (ends a head-tilt Glanceboard) | Confirmed (code); needs the CFW |
| Head (IMU) | raw accelerometer stream | `IMU_DATA_REPORT` x/y/z | Confirmed (code, docs) |
| Microphone | "Hey Even" wakeword | `wakeword` | Confirmed (code) |
| Microphone | stock mixed stream | LC3, 16 kHz mono | Confirmed (code, docs) |
| Microphone | per-temple raw mics (4 mics) | CFW `mic_control` PCM stream | Confirmed (code); hardware arm is gated |
| Wear sensor | put on / take off | wear state | Confirmed (code), Community |
| Phone (Android) | mirror touches, touchpad, phone mic, synthetic wakeword | same events as the glasses | Confirmed (code) |
| BLE keyboard | key presses via the glasses | keyboard events | Confirmed (code); needs the CFW |

There is no camera, no speaker for feedback, no button, and no eye tracking
on the G2. Haptics are not exposed either. Every input is one of the above.

## 2. Temple touchpads

### 2.1 Hardware

Each temple (arm) has a capacitive touch strip near the hinge. Both temples
recognise the same gestures. The firmware does the recognition; the phone only
ever sees finished gestures, never raw touch coordinates or touch-down events.
That is the main difference from the R1 ring and the phone pad, which also
send a touch-down (`ring-press`) before a gesture is recognised.

### 2.2 Gestures

| Gesture | Firmware event (`OsEventTypeList`) | Faceclaw `InputEvent.type` |
| --- | --- | --- |
| Single tap | `CLICK_EVENT` = 0 | `click` |
| Swipe one way | `SCROLL_TOP_EVENT` = 1 | `scroll-up` |
| Swipe the other way | `SCROLL_BOTTOM_EVENT` = 2 | `scroll-down` |
| Double tap | `DOUBLE_CLICK_EVENT` = 3 | `double-click` |
| Press and hold | `LONG_PRESS_EVENT` = 9 (the SDK name; Faceclaw calls it `RING_LONG_PRESS_EVENT`) | `long-press` |
| Release after hold | `LONG_PRESS_RELEASE_EVENT` = 10 | `long-press-release` |
| Tap, then hold | `SHORT_THEN_LONG_PRESS_EVENT` = 11 (CFW extension) | `short-then-long-press` |

Which physical swipe direction is "top" and which is "bottom" is not
documented. Even's support page only says "swipe forward or backward to
browse". **Unverified**: confirm on glasses with the Developer > Input events
app (`app/apps/developer/input-events.ts`), which prints each event and its
source live.

Timing: Even documents the hold as about 1 second (the old Menu gesture, and
the hold half of tap-then-hold). The phone stand-in recogniser
(`app/phone-ui/phone-gestures.ts`) uses 500 ms. g2-kit-unofficial reports a
list-container long press at more than 500 ms. **Unverified** which threshold
the temples use under the CFW.

### 2.3 Left vs right

Every touch event carries an `EventSourceType`:

| Value | Name | Faceclaw `InputSource` |
| --- | --- | --- |
| 0 | `TOUCH_EVENT_FORM_DUMMY_NULL` (sic) | none |
| 1 | `TOUCH_EVENT_FROM_GLASSES_R` | `right-arm` |
| 2 | `TOUCH_EVENT_FROM_RING` | `ring` (out of scope) |
| 3 | `TOUCH_EVENT_FROM_GLASSES_L` | `left-arm` |
| 4 | Faceclaw-only synthetic: watch | `watch` (out of scope) |

Facts that matter for UI:

- **Faceclaw treats both temples identically today.** Nothing in the shell
  or the apps branches on `left-arm` vs `right-arm`. The source is used only
  for analytics (`app/analytics/analytics-sources.ts`), the Input events
  developer app, and when reporting to Even Hub apps
  (`app/apps/evenhub/session.ts`: right = 1, left = 3).
- **Scroll events often arrive without a source.** Stock scroll notifications
  usually leave it at 0, so `scroll-up`/`scroll-down` may have
  `source: undefined` (`scrollEvent()` in `app/ui/shell/shell.ts`). You
  cannot reliably give left and right swipes different meanings.
- Taps, double taps and holds do carry their side, so per-side meanings
  are possible for those. Nothing uses that yet.
- Community note (g2-kit-unofficial `ble/docs/events.md`): only the right arm
  emits async events over BLE, and left-temple gestures are relayed through
  it. Faceclaw still sees source 3 for the left temple, so the side survives
  the relay.

### 2.4 Where gestures are consumed before Faceclaw sees them

- **Screen dark, outside an Even Hub page:** the stock firmware consumes the
  double tap itself and only reports that the display woke. Faceclaw gets
  `display-wake` with `doubleTap: true`, not `double-click`
  (`rawInputEventToPayload` in `app/ui/shell/shell.ts`).
- **Long press:** on stock firmware a long press opens the system's
  force-quit or Menu dialog and never reaches the app. The Faceclaw CFW
  (g2flash patches) forwards it instead, with the temple as source
  (`FACECLAW_GESTURE_EVENT_LONG_PRESS` in `BleProtocol.kt`).
- **Tap-then-hold** is the stock Menu gesture since firmware 2.2.9. The CFW
  forwards it as event 11.
- **Text containers:** g2-kit-unofficial reports that taps on a text
  container arrive as a system `CLICK_EVENT` with no container name, while
  list containers send a named `listEvent`. Faceclaw draws its own UI, so
  this only matters for Even Hub apps.

### 2.5 Wire format (BLE)

Touch events arrive as EvenHub async frames, service id `0xE0`, decoded in
`native/kotlin/shared/.../g2protocol/G2Event.kt`:

```
EvenHub payload
  field 13 DeviceEvent
    field 1 ListEvent  { 2: containerName, 5: eventType }   -> kind "list-click"
    field 2 TextEvent  { 2: containerName, 3: eventType }   -> kind "text-click"
    field 3 SysEvent   { 1: eventType, 2: eventSource,
                         3: IMU {1:x, 2:y, 3:z} (floats),
                         4: exitReason,
                         100: Faceclaw ring metadata (ring only) } -> kind "sys-event"
```

Missing `eventType` means 0 (`CLICK_EVENT`): protobuf drops zero-valued
fields, and Even Hub apps test `eventType === 0 || eventType === undefined`.

Kotlin turns the frame into a `G2Event`, the TypeScript side receives it as a
`RawInputEvent`, and `rawInputEventToInputEvent()` in `app/ui/shell/shell.ts`
turns it into the `InputEvent` union in `app/ui/gestures.ts`.

### 2.6 In the Even Hub SDK

For comparison, `@evenrealities/even_hub_sdk` 0.0.16 exposes the same enum to
web apps: `OsEventTypeList` 0 to 10 (it calls 9 and 10 `LONG_PRESS_EVENT` and
`LONG_PRESS_RELEASE_EVENT`) and `EventSourceType` 0 to 3. Events arrive via
`bridge.onEvenHubEvent()` as `listEvent`, `textEvent`, `sysEvent`,
`audioEvent` or `menuItemClickEvent`. Since the official contextual menu
(`menuObject`, up to 10 top-level items, 32-byte labels) is opened by the
system with tap-then-hold, apps get `menuItemClickEvent` rather than the raw
gesture. Faceclaw runs Even Hub apps itself (`app/apps/evenhub/`) and passes
them temple events with their side.

## 3. Head motion (IMU)

| Signal | How | Status |
| --- | --- | --- |
| Head-up wake | CFW head-tilt branch sends `HEAD_UP_EVENT` = 12 while the display sleeps; Kotlin turns it into `display-wake` | Confirmed (code) |
| Head-down | `HEAD_DOWN_EVENT` = 15, sent while a page is up once the head drops 20 degrees below the head-up threshold | Confirmed (code) |
| Raw IMU stream | `CMD_OPEN_IMU` (19) turns on `IMU_DATA_REPORT` = 8 sys-events with x/y/z floats; the rate is an `ImuReportPace` code (100 to 1000, not Hz) | Confirmed (code, docs) |
| Compass heading | CFW compass report on the navigation sid `0x08` | Confirmed (code) |

The head-up angle is set in Settings (Glanceboard's head tilt angle, or the
glasses' own setting), with a live pitch readout (`app/g2/head-angle.ts`).
Faceclaw treats a head-up wake as a plain wake of the regular UI, or opens the
Glanceboard when that is enabled. Head tilt is a wake signal, not a pointing
device: there is no head-tracked cursor today.

## 4. Microphone

### 4.1 Hardware

Four microphones: each temple has a 2-mic array, a front mic near the hinge
and a rear mic near the touchpad (`app/apps/microphones/mic-protocol.ts`).

### 4.2 Capture paths

| Path | What you get | Status |
| --- | --- | --- |
| **Wakeword "Hey Even"** | The glasses detect it on-device and send `EvenAIDataPackage` on sid `0x07` with status `EVEN_AI_WAKE_UP` (1). `EVEN_AI_ENTER` (2) is a manual entry and `EXIT` (3) a teardown. Faceclaw maps only WAKE_UP to `wakeword`. The CFW stops the stock Even AI app from launching, so the wakeword is Faceclaw's to handle. | Confirmed (code) |
| **Stock mixed stream** | Enabled by EvenHub audio control (`CMD_AUDIO_CONTROL` in `BleProtocol.kt`). 205-byte packets: 5 LC3 frames of 40 bytes (10 ms each, 16 kHz mono, so 50 ms per packet), then a signed int16 signal-strength ratio, a signed int16 direction-of-arrival angle in degrees, and a 1-byte counter (`audio/Lc3PacketFramer.kt`). Both arms can relay the same packet, so late copies (counter gap 0 or 128 and up) are dropped. | Confirmed (code) |
| **Per-temple raw mics** | CFW `mic_control`: write settings field 103, read status on 104, stream `SM` frames. Each temple streams its own front and rear pair as interleaved PCM16 (or LC3) with a 90 s lease renewed by `RENEW`. The phone picks which of the 4 mics feed levels, beamforming, captions and recording. The `ARM_HW` flag that powers the mic front end is off by default until the tap is validated on spare hardware. | Confirmed (code); gated |
| **Phone microphone** | 16 kHz mono PCM16 from Android's mic (`VoiceCaptureHost.openPhoneMic`), used without glasses or when chosen. | Confirmed (code) |
| **Recording replay** | A saved `.mka` recording replayed through the same pipeline (Transcribe app). | Confirmed (code) |

Discrepancy to know about: g2-kit-unofficial's `ble/docs/audio.md` describes
the 205-byte packet as a 2-byte header plus one 203-byte, 20 ms LC3 frame, and
says the enable command is Cmd 18. Faceclaw's layout comes from the firmware
source (`service_audio.c`) and decodes correctly in practice, so trust
Faceclaw's.

The Even Hub SDK gives web apps processed PCM rather than LC3:
`bridge.audioControl(true, AudioInputSource.Glasses | Phone)`, then
`audioEvent { audioPcm, source, direction, speakerRole }`. `direction` is the
same raw int16 direction tag, and `speakerRole` (self / other / unknown) is the
Even app's own classifier. A startup page must exist before the glasses mic
can open.

### 4.3 Transcription

Settings > Transcription Provider (`voiceProviderSetting` in
`app/ui/dashboard-settings.ts`):

- On-device: Moonshine (default) or Whisper, via sherpa-onnx, fully on the
  phone.
- Cloud: ElevenLabs, OpenAI (Whisper realtime), Soniox, each with an API key.
- A self-hosted OpenAI-compatible Whisper server.

Transcripts use replace semantics: each partial is the full best guess for
the utterance so far, not a delta. The capture pipeline
(`audio/VoiceCaptureSession.kt`) also does a direction-of-arrival beam gate,
noise suppression, endpointing and optional speaker verification.

### 4.4 How voice input starts and stops

| Trigger | Default | Ends when |
| --- | --- | --- |
| "Hey Even" | Voice input, with Send to Assistant highlighted. Can be set to Turn Screen On or Ignore (`wakeWordActionSetting`). Works from a dark screen. | Silence (hands-free) |
| Long press, screen on | Voice input (`longPressActionSetting`), unless the app in front claims the long press | Release (default), silence, or tap (`longPressListenUntilSetting`) |
| Wake gesture, screen dark | Only if Settings > Wake gestures sends a gesture to Voice | Release (held gestures), silence, or tap |
| From a menu | Voice dialog | Tap |

After capture, the voice dialog becomes a menu: scroll to pick, tap to choose
among Send to Assistant, Type Into App, Continue and Discard
(`app/ui/shell/voice-input.ts`).

## 5. Other inputs

- **Wear detection.** A proximity sensor on the nose bridge reports worn or
  removed (community, `ble/docs/settings.md`). Faceclaw records the wear
  state (`app/g2/glasses-presence.ts`) and uses it for Timers and presence,
  not as a UI gesture.
- **Charging case.** Case info arrives on sid `0x81` (battery, lid and charge
  state). Status only, not a UI input.
- **Ambient light.** CFW `als_sensor` on settings field 105. Drives brightness,
  not input.
- **Bluetooth keyboard (CFW).** The glasses can host one BLE HID keyboard
  (settings fields 130/131, `app/g2/keyboard/`). A key press can also wake the
  display.

## 6. Phone (Android) inputs

The phone app can stand in for every glasses input:

- **Mirror touches** (Settings > Touch mirror, `mirrorTouchSetting`): touches on the phone's live
  mirror act on the glasses UI. Tap selects what it lands on, double tap goes
  back, a hold opens the menu, swipes navigate.
- **Phone touchpad** (`phoneInputStyleSetting`, `phone-gestures.ts`): imitates
  either the watch (four-way swipes, tap, double tap or two fingers for back,
  hold, tap-then-hold) or the ring (vertical swipes scroll; tap, double tap and
  hold). Same event types as the glasses.
- **Synthetic wakeword**: a mic button that injects `wakeword`.
- **Phone mic**: an audio source for voice input (see 4.2).

These are the fastest way to test UI without wearing the glasses.

## 7. How Faceclaw maps the temple gestures today

### Screen on

| Gesture | App switcher (sidebar focused) | Inside an app window | Voice dialog / menus |
| --- | --- | --- | --- |
| Tap | Enter the selected app | Select / activate | Choose the highlighted row |
| Swipe | Move selection (wraps) | Move cursor or scroll | Move highlight |
| Double tap | **Turn the display off** | Back, or close (per app) | Back / cancel |
| Hold | Voice input (default) or context menu | Voice input, unless the app claims the hold; over an open context menu, switch columns | Ignored by the shell; release ends push-to-talk |
| Tap-then-hold | Context menu of the foreground app | Context menu (the System entries are drawn by the shell if the app gives none within the fallback window) | Ignored |

### Screen dark (Settings > Wake gestures, `app/g2/wake-gestures.ts`)

Each of double tap, hold and tap-then-hold can go to the App switcher, Last
app, Glanceboard or Voice. At least one must lead to the regular UI (switcher
or last app), or there would be no way back to Settings; the settings repair
this automatically. Tap and swipe do nothing while the screen is dark.

### On-glasses hint glyphs (`app/ui/gestures.ts`)

`●` tap, `●●` double tap, `▲▼` swipe, `—` hold, `●—` tap-then-hold.

## 8. UI design rules for these inputs

The input budget is small: one axis of motion (swipe), two discrete actions
(tap, double tap), and two held actions (hold, tap-then-hold), plus voice.
There is no pointer and no touch-down feedback. Design for that.

### Roles

| Role | Use | Why |
| --- | --- | --- |
| Move / navigate | Swipe | The only continuous input; cheap and repeatable. Treat it as a 1-D cursor over a list. |
| Select / confirm | Tap | Single, deliberate, and the most reliable gesture. |
| Back / cancel | Double tap | Consistent everywhere. At the switcher root it sleeps the display, so a stray double tap is always recoverable. |
| Context actions | Tap-then-hold | Hard to trigger by accident; the platform-wide menu gesture since 2.2.9. |
| Talk | Hold (push-to-talk) or "Hey Even" | Hold gives a precise start and stop; the wakeword is hands-free. |
| Rare or app-specific | Hold, when the app claims it | Only if the app has no text input. Otherwise leave it for voice. |

### Rules

1. **Never confirm on a swipe.** A swipe only moves the cursor. Swipes are the
   easiest gesture to trigger by accident (adjusting the glasses, brushing
   hair), and scroll events often arrive without a side. This is why Claude
   Code permission prompts on the glasses use **cursor only** swipes (the
   user's choice in the wayfinding redesign): a swipe moves between Allow and
   Deny, and only a tap commits.
2. **Irreversible or outward actions take two steps.** Approve, send, delete,
   pay, run a command: move to the option, then tap, then show what happened.
   Default the highlight to the safe choice (Deny, Cancel, Discard), so a
   reflexive tap does nothing harmful.
3. **Never put a destructive action on double tap.** It is the universal back
   and is often fired while trying to wake the screen.
4. **Don't depend on left vs right.** Scrolls are often unsourced, and people
   use whichever hand is free. If a per-side meaning is ever added, make it a
   shortcut for something reachable another way.
5. **Show the gestures.** Use the hint glyphs on screen for any view that
   isn't a plain list. There is no tooltip or hover.
6. **Lists over grids.** One axis means a grid needs mode switching (see
   `icon-grid.ts`'s row mode). Prefer a vertical list; wrap around at the
   ends only for short menus.
7. **Voice for text, gestures for choice.** Anything that needs words goes to
   voice with a review step (the voice dialog's Send / Continue / Discard),
   never straight to an action.
8. **Feedback within one frame.** There is no touch-down event from the
   temples, so the first feedback the user gets is your redraw after the
   gesture. Keep it immediate, and keep the change visible (a moved highlight,
   not a subtle tint).
9. **Respect the wake rule.** Some gesture must always lead back to the app
   switcher.

## Sources

- Faceclaw code, as cited above: `app/g2/events.ts`, `app/ui/gestures.ts`,
  `app/ui/shell/shell.ts`, `app/g2/wake-gestures.ts`,
  `app/ui/long-press-settings.ts`, `app/ui/dashboard-settings.ts`,
  `app/apps/microphones/mic-protocol.ts`,
  `native/kotlin/shared/src/commonMain/kotlin/com/faceclaw/app/g2protocol/G2Event.kt`,
  `.../g2protocol/BleProtocol.kt`, `.../audio/Lc3PacketFramer.kt`,
  `.../audio/VoiceCaptureSession.kt`.
- Even Realities support, glasses Menu gestures:
  https://support.evenrealities.com/hc/en-us/articles/14269160297999
- Even Hub developer docs, input sources:
  https://hub.evenrealities.com/docs/guides/input-events
- Even Hub SDK `@evenrealities/even_hub_sdk` 0.0.16 (npm), `dist/index.d.ts`
  and `README.md`: `OsEventTypeList`, `EventSourceType`, `audioControl`,
  `AudioEvent`, `imuControl`, `menuObject`.
- g2-kit-unofficial, `ble/docs/events.md`, `audio.md`, `settings.md`:
  https://github.com/Commute773/g2-kit-unofficial
- g2flash CFW patches (long press, head-up, `mic_control`, keyboard):
  https://github.com/jimrandomh/g2flash
