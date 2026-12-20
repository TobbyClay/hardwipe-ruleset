# Hardwipe Ruleset 0.7.62

Update [Hardwipe Ruleset](https://github.com/TobbyClay/hardwipe-ruleset/releases/latest/download/module.json) in Foundry Setup. Keep [Ready Set Midi 14.0.10.5](https://github.com/TobbyClay/hardwipe-ruleset/releases/latest/download/ready-set-midi-module.json) installed. No settings changes or data migration are needed.

## Weapon attacks

Automatic weapons can now post the weapon, attack and damage together even when no token is targeted. Ranged modifiers and cover information travel with the roll. Clear shots skip the extra cover write. Creature attacks still wait for the private GM ruling before damage applies. Wall impacts still require a saved proposal and GM approval.

The same [automatic roll requirements](https://github.com/TobbyClay/hardwipe-ruleset/blob/v0.7.62/docs/RELEASE-0.7.61.md) apply. Untargeted shots need no GM ruling. Manual rolls, reactions, direct wall shots and workflows with additional prompts keep their separate steps. The companion still publishes available results after 350 ms if damage stalls.

## Chat

With another sidebar tab open, new roll notifications skip the gap and fade-in animations. Foundry still controls visibility, expiry and dismissal. Pinned chat logs now follow the newest roll after layout and before paint.

For a timing check, open Chat at the bottom and enter `/hwperf start` on each client. Click a weapon on the Turn tab. Look for zero between the card, attack and damage on a combined post. The sender's **weapon to damage** includes the click and two animation frames. A card replaced during those frames is checked by message ID. The private review and the GM's decision take additional time. Use `/hwperf stop` to end capture.
