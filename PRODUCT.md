# Product

<!-- impeccable:product-schema 1 -->

## Platform

android

## Users

One user: the owner of this fork, a developer who wears Even Realities G2
glasses daily. This fork is personal and is not proposed upstream.

Main jobs, in order:
- Follow and steer Claude Code sessions mirrored to the glasses
  (via g2mirror): see the output, know what the agent is doing or waiting on,
  and answer its prompts.
- Ask the voice assistant questions and get answers on the lens.
- See reminders.

Controls used: temple touchpads, voice (wake word), and the phone or Wear OS
watch. The R1 ring is not a primary input.

## Product Purpose

Faceclaw is an unofficial Android app that replaces the Even app as the user
interface for G2 glasses running g2flash custom firmware. The phone app renders
every glasses frame and streams it over Bluetooth. This fork redesigns both the
glasses interface and the phone app around the owner's agent-centred use.

Success: the glasses feel like a calm, modern companion for working with
Claude Code and the assistant, easy to navigate, and no longer dated or
generic.

## Positioning

Unlike the stock Even app, Faceclaw owns the whole 640x480 display, runs any
LLM or agent the user configures, and mirrors terminal agents onto the lens.
This fork leans into that: the glasses are a working surface for an AI coding
agent.

## Operating Context

- Glasses: G2 waveguide display, 4-bit green (16 levels). Black pixels are see-through,
  so lit pixels are the only ink. Worn while seated at a desk or while moving.
- Bandwidth: every frame and animation costs Bluetooth bandwidth and battery.
- Phone app: Android, NativeScript (TypeScript + XML + CSS) with Kotlin for
  Bluetooth and platform work. Used mainly for settings. Follows the system
  light/dark theme.

## Capabilities and Constraints

- All existing Faceclaw features and controls stay (see website/content/features.md).
- Glasses UI: home is a small glance strip (time, next reminder, agent status)
  over a clear view. Screen density is a user setting with three levels:
  glanceable, balanced, power-user dense. Motion is subtle.
- The Claude Code view balances output, agent status, and quick replies.
- Upstream (jimrandomh/faceclaw) ships almost weekly. The redesign must stay
  mergeable: change visuals through tokens, themes, and shared components
  rather than restructuring upstream code.
- Delivered as one complete redesign, reviewed at the end.
- The owner can test on an Android phone with G2 glasses running the custom
  firmware.

## Brand Commitments

- Name and logo: Faceclaw (images/FaceclawAppIcon.png).
- Feel: the calm and polish of visionOS combined with developer-native
  precision.
- Must not look like a sci-fi HUD (glowing brackets, reticles) or a retro
  terminal costume (CRT green screen, scanlines).
- Thai and English are both first-class: fonts and layouts must work for
  both, and some UI is in Thai.

## Evidence on Hand

- Real glasses captures: website/screenshots/*.png.
- No testimonials or usage metrics; none are needed for a personal fork.

## Product Principles

1. The agent comes first: the most-used path (Claude Code, assistant) is the
   shortest path.
2. Glance, then go deeper: every screen reads in a second, details on demand.
3. Light is ink: design for a see-through display where every lit pixel costs
   attention, battery and bandwidth.
4. Two scripts, one system: Thai and English look equally deliberate.
5. Stay mergeable: restyle through shared layers, never fork the structure.

## Accessibility & Inclusion

Legibility on a dim green waveguide in daylight and while moving: generous
size and contrast at every density level.
