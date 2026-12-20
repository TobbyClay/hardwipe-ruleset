# Hardwipe Ruleset 0.7.59

Hardwipe loads templates for dice, skill checks and weapon cards in the background when the game is ready. This avoids several sequential template requests on a first roll. Plain dice skip an unused item lookup and cards do less duplicate work when deciding whether they can fold.

## Faster pending attacks

Ready Set Midi can prepare damage while Hardwipe saves the pending attack and sends the GM a private review. Damage can appear on the pending card before the review arrives. The workflow waits for the linked review and the GM ruling before applying the outcome. A failed review stops the attack. A reroll replaces the old decision and an old reply cannot approve the replacement roll.

Ready Set Midi 14.0.10.4 combines attack and damage on eligible automatic attacks. The weapon card still opens first. Reactions, manual choices, rerolls and a custom chat cache time can produce separate steps. This update preserves the world's settings, including damage application and roll visibility.

## Optional roll timing

1. Open the main chat sidebar and enter `/hwperf start` on each client you want to measure. Capture runs locally for ten minutes or until you enter `/hwperf stop`.
2. Keep the chat scrolled to the bottom. Roll one at a time with `/gmroll 1d6` or Shift-click a skill for a fast check. Roll permissions and privacy are unchanged.
3. The GM can enter `/hwperf report` to see the median, 95th percentile and maximum for the local client. Received rolls start at receipt, so they only measure local processing. Each client can inspect its own `HardwipeTiming` browser console records. Starting again resets the in-memory report.

Timing begins at the browser input timestamp and ends at the second animation frame after chat insertion. This approximates display. It excludes physical screen latency. Hidden or incomplete samples are flagged. The report covers the last 200 entries, including flagged entries. The console includes message IDs and timing metadata for pairing clients, without character names, formulas or results. No diagnostics are sent to other clients or saved in the world.

The create interval includes both network and application work. For two windows on the same computer, match records by message ID and subtract the sender's input timestamp from the later end timestamp. Do not compare absolute timestamps on unsynchronized devices.

For an attack, the report tracks changes to a single usage card in chat. It measures the gaps from card insertion to the attack, from attack to damage, and from damage to the recorded ruling. These gaps use chat updates, exclude the initial weapon click and can include prompts, animations and time spent waiting for a GM. They are separate from the input-to-frame measurements for dice and skills.

## Installation

In Foundry Setup, update both [Ready Set Midi](https://github.com/TobbyClay/hardwipe-ruleset/releases/latest/download/ready-set-midi-module.json) to 14.0.10.4 and [Hardwipe Ruleset](https://github.com/TobbyClay/hardwipe-ruleset/releases/latest/download/module.json) to 0.7.59. With the older companion, Hardwipe overlaps GM review with damage preparation but cannot combine the two rolls in one update.
