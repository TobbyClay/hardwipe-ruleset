# Hardwipe 0.7.65 · Jolt

The GM can interrupt every connected screen for about five seconds. A windshield fractures over the scene, then the screen cuts to black. The red eyes hold still as Pale green appears in the corners. A brief blackout follows, then the scene cuts back in.

## Use it

Type `/jolt` in chat as GM. Every connected client plays the same short interruption with sound, then the table comes back. Type `/jolt me` to play it on your own screen first. The command stays out of the chat log. Nothing in the world is changed or stored.

- The sound follows each client's **Interface** volume.
- Reduced motion skips the impact animation and fades the image in and out.
- A macro can call `game.hardwipe.jolt.play()`, or pass `{ users: [ids] }` to reach only some players.

Players cannot send a jolt. Reaching other clients needs socketlib, which Hardwipe already requires.

## Installation

Update [Hardwipe Ruleset](https://github.com/TobbyClay/hardwipe-ruleset/releases/latest/download/module.json) in Foundry Setup. This release retains [Ready Set Midi 14.0.10.6](https://github.com/TobbyClay/hardwipe-ruleset/releases/latest/download/ready-set-midi-module.json). No world migration is required.
