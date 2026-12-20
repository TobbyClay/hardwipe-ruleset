# Hardwipe Ruleset 0.7.58

Ordinary rolls and chat messages no longer redraw every open character sheet. In a two-client test with one sheet open per client, this removed 160 unnecessary sheet redraws across 80 rolls. How quickly rolls appear in chat still depends on the server, connection and other modules.

- Hidden Turn tabs refresh when opened. Pending requests, saves and concentration checks still update, and closed requests cannot be rolled from an outdated row.
- The GM's roll request queue only schedules redraws while the queue is visible.
- Roll Tracker reuses the same archive lookup across a batch of rolls. Existing sessions and notes keep their current format.

## Installation

Update Hardwipe Ruleset from Foundry Setup using the [module manifest](https://github.com/TobbyClay/hardwipe-ruleset/releases/latest/download/module.json). Ready Set Midi remains at 14.0.10.3. No companion update or data migration is needed.
