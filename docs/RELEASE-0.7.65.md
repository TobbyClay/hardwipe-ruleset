# Hardwipe 0.7.65 · Jolt

The GM can interrupt every connected screen for eight seconds. A windshield cracks instantly over the scene. The colors split and the image collapses to a point. A pair of red eyes holds still with faint Pale circuits in the corners. A low mechanical drone fades out with the eyes before the lens refocuses.

## Use it

Open **Compendium Packs → Hardwipe → Hardwipe · Macros** as GM. Drag **Jolt — Preview** to a free hotbar slot to play it for yourself or **Jolt — Everyone** to play it for the whole table. Click the macro to start immediately. Playback leaves the scene unchanged.

- The sound follows each client's **Interface** volume.
- Reduced motion replaces the impact, glitch and reboot animations with fades.
- A macro can call `game.hardwipe.jolt.play()`, or pass `{ users: [ids] }` to reach only some players.

Players cannot send a jolt. Reaching other clients needs socketlib, which Hardwipe already requires.

## Installation

Update [Hardwipe Ruleset](https://github.com/TobbyClay/hardwipe-ruleset/releases/latest/download/module.json) in Foundry Setup. This release retains [Ready Set Midi 14.0.10.6](https://github.com/TobbyClay/hardwipe-ruleset/releases/latest/download/ready-set-midi-module.json). No world migration is required.
