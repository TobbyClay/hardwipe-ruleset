# Hardwipe Ruleset 0.7.60

The [automatic attack improvements](RELEASE-0.7.59.md) from 0.7.59 are included. Update [Hardwipe](https://github.com/TobbyClay/hardwipe-ruleset/releases/latest/download/module.json) and use [Ready Set Midi 14.0.10.4](https://github.com/TobbyClay/hardwipe-ruleset/releases/latest/download/ready-set-midi-module.json).

## Measuring the whole attack

Enter `/hwperf start` in the main chat on each client, keep the chat visible at the bottom and click a weapon activity. A click passed through D&D5e to its matching usage card within ten seconds starts a **weapon to damage** measurement. It ends two animation frames after the damage appears in chat. Dialogs and reactions count toward that time. A macro without a trusted click still has the separate card update timings. The receiving client's clock starts at receipt of the weapon card.

Use `/hwperf report` as GM for local results or inspect the local `HardwipeTiming` console entries. For windows on one computer, match by message ID and subtract the sender's start from the later end timestamp. Cross-device clocks may differ. Hidden or incomplete samples are flagged. The first and second frame intervals both start at chat insertion.

In browsers that support long animation frame reporting, `HardwipeFrame` entries identify slow frames around a roll. They show the largest script's package when available, total script time, forced layout time and timing of the rendering phase. These measurements overlap. A package name alone cannot establish the cause of the delay.

Timing stays off until started and ends after ten minutes or with `/hwperf stop`. No chat text, rolls, script contents, full URLs or player names are included in timing records. No changes to saved world data or settings are required.
