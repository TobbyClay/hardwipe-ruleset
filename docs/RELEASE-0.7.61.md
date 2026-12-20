# Hardwipe Ruleset 0.7.61 and Ready Set Midi 14.0.10.5

Update both [Hardwipe Ruleset](https://github.com/TobbyClay/hardwipe-ruleset/releases/latest/download/module.json) and [Ready Set Midi](https://github.com/TobbyClay/hardwipe-ruleset/releases/latest/download/ready-set-midi-module.json) in Foundry Setup.

## Automatic weapon attacks

Eligible targeted weapons now send the weapon card, attack, damage and pending review together. This saves a server round trip. The GM still receives a private review and decides the result before damage applies.

The new path requires automatic, fast-forwarded attack and damage rolls, automatic hit checks, no confirmation step, a reachable GM and the default zero chat cache interval. Manual rolls, active undo, templates, additional activities and on-use macros keep their existing paths. A reaction can publish the card early. A 350 ms fallback prevents a delayed roll from holding the card indefinitely.

Ready Set Midi requests D&D5e usage data with `create: false` on eligible attacks. Modules observing the D&D5e usage hooks may receive data before the chat document exists. Use `createChatMessage` for the saved card. An interrupted publication cannot authorize damage.

## Timing

Use `/hwperf start` in each client's main chat with the log visible at the bottom. The sender's **weapon to damage** measurement begins at the trusted activity click. The receiving client's **received to damage** measurement begins when the message arrives. Each ends two animation frames after damage appears. A single insertion can show zero for both intermediate gaps. GM decision and application time are separate.

Use `/hwperf report` as GM for local results and `/hwperf stop` on each client to finish. See the [timing guide](https://github.com/TobbyClay/hardwipe-ruleset/blob/v0.7.61/docs/RELEASE-0.7.60.md) for comparing clients. No settings or data migration are required.
