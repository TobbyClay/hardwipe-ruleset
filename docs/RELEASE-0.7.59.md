# Hardwipe Ruleset 0.7.59

Hardwipe now loads the templates for dice and skill checks in the background when the game is ready. This avoids several sequential template requests on a first roll. Plain dice skip an unused item lookup and cards do less duplicate work when deciding whether they can fold.

## Optional roll timing

1. Open the main chat sidebar and enter `/hwperf start` on each client you want to measure. Capture runs locally for ten minutes or until you enter `/hwperf stop`.
2. Keep the chat scrolled to the bottom. Roll one at a time with `/gmroll 1d6` or Shift-click a skill for a fast check. Roll permissions and privacy are unchanged.
3. The GM can enter `/hwperf report` to see the median, 95th percentile and maximum for the local client. Received rolls start at receipt, so they only measure local processing. Each client can inspect its own `HardwipeTiming` browser console records. Starting again resets the in-memory report.

Timing begins at the browser input timestamp and ends at the second animation frame after chat insertion. This approximates display. It excludes physical screen latency. Hidden or incomplete samples are flagged. The report covers the last 200 entries, including flagged entries. The console includes message IDs and timing metadata for pairing clients, without character names, formulas or results. No diagnostics are sent to other clients or saved in the world.

The create interval includes both network and application work. For two windows on the same computer, match records by message ID and subtract the sender's input timestamp from the later end timestamp. Do not compare absolute timestamps on unsynchronized devices.

## Installation

Update Hardwipe Ruleset from Foundry Setup using the [module manifest](https://github.com/TobbyClay/hardwipe-ruleset/releases/latest/download/module.json). Ready Set Midi remains at 14.0.10.3. No companion update is needed.
