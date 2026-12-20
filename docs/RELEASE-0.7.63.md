# Hardwipe 0.7.63 and Ready Set Midi 14.0.10.6

Update both [Hardwipe Ruleset](https://github.com/TobbyClay/hardwipe-ruleset/releases/latest/download/module.json) and [Ready Set Midi](https://github.com/TobbyClay/hardwipe-ruleset/releases/latest/download/ready-set-midi-module.json) in Foundry Setup. No migration or settings change is needed.

## Weapon rolls

Ready Set Midi skips the round trip to the GM for an empty damage list when undo is off. Automatic untargeted weapons that post attack and damage together now start with the final item type. This avoids changing the timestamp and rendering the same card again just to finish the action. Changes to buttons still go through Foundry. Targeted attacks keep their review and damage controls.

## Measuring the delay

Open the chat log at the bottom and enter `/hwperf start` on both clients. Roll from the character sheet. The sender records **weapon to completion** when Midi finishes, including time spent waiting for any decision. **Weapon to damage** still measures through two animation frames after the damage card enters chat. A quick workflow can still have a long wait for display.

Long frame logs now distinguish the longest script from the script that spent the most time forcing layout. The latter may be responding to another module's changes. Use `/hwperf stop` to end capture.
