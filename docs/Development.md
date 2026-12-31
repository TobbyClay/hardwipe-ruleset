# Release and audited development status

[← Overview](../README.md) · [Combat changes](Combat.md) · [Wall changes](Walls.md)

## Release builds

**Hardwipe Ruleset 0.7.67** pairs with **Ready Set Midi 14.0.10.6**. The [latest public release](https://github.com/TobbyClay/hardwipe-ruleset/releases/latest) supplies the stable installer manifests. The companion ZIP is unchanged from 0.7.64 and its manifest still points to the identical asset from 0.7.63.

Jolt ships as a GM macro pack with two entries, [Preview and Everyone](GM.md#jolt). Package the compiled `packs/macros` database and all files under `assets/jolt`, including the eight-second `optics.mp3`. No world migration is needed for Jolt.

**Release notes** · [0.7.67](RELEASE-0.7.67.md) · [0.7.66](RELEASE-0.7.66.md) · [0.7.65](RELEASE-0.7.65.md) · [0.7.64](RELEASE-0.7.64.md) · [0.7.63](RELEASE-0.7.63.md) · [0.7.62](RELEASE-0.7.62.md) · [0.7.61](RELEASE-0.7.61.md) · [0.7.60](RELEASE-0.7.60.md) · [0.7.59](RELEASE-0.7.59.md) · [0.7.58](RELEASE-0.7.58.md) · [0.7.57](RELEASE-0.7.57.md) · [0.7.56](RELEASE-0.7.56.md) · [0.7.55](RELEASE-0.7.55.md) · [0.7.54](RELEASE-0.7.54.md) · [0.7.53](RELEASE-0.7.53.md) · [0.7.52](RELEASE-0.7.52.md) · [0.7.51](RELEASE-0.7.51.md) · [0.7.50](RELEASE-0.7.50.md) · [0.7.49](RELEASE-0.7.49.md) · [0.7.48](RELEASE-0.7.48.md)

The previous Ready Set Midi 14.0.10.5 build stages the usage card for eligible automatic weapons with or without targets. It sends the rolls and pending state in one create. A reaction or a 350 ms timeout publishes the available state early. The existing 100 ms batch still covers eligible attacks on previously created cards. The 14.0.10.5 JavaScript SHA256 is `3DDCBCDE4EB769F7FB9776C488943E245BE617217F57FEC0A762F344D1EEE7D9`.

0.7.47 was built and documented but never published on GitHub; everything in it shipped in 0.7.48, so the previous public installer was 0.7.40. The 0.7.41 audited preview below is historical; everything in it shipped too.

## Roll performance in 0.7.58

Ordinary rolls skip Turn updates on sheets with no waiting rows.
Pending rows still expire as chat advances. Hidden Turn tabs refresh when opened, and requests,
saves, answers, edits and deletions still update the waiting list. The GM queue only schedules
redraws while open. Roll Tracker shares one archive snapshot per write batch.

For a runtime check, open the same test character on separate GM and player clients. With Turn
hidden, alternate plain dice and Investigation checks. Watch `renderHardwipeCharacterSheet` on
both clients for unwanted redraws. Send a request, open Turn, then close, reopen and delete the
request from the GM client. Verify the player can act only on current rows. Measure input to
visible chat on both clients separately from sheet redraw counts.

## Audited preview

The **0.7.41 / Ready Set Midi 14.0.10.2** source cohort is under review in the repository's `audit/0.7.41-runtime-fixes` branch. It includes:

- A compact native wall editor section at the bottom of the window, so the GM can assign a saved wall type.
- Source-specific ranged advantage/disadvantage hints with no generic manual-mode notice and no automatic roll-mode change.
- Approval for all targeted creature attacks, including GM/NPC rolls and player-owned targets, with natural 20/1 confirmation, keyed rerolls, stale-decision rejection, current chat-state reads, a retroactive card-update review hook, and the gate before saves.
- Damage and on-hit effects blocked until approval; no stale stored-damage fallback when the live workflow is unavailable.
- Per-target critical damage retained in the native mitigation and Shield Block path, including damage properties and rounding.
- Shield durability, state concurrency, concentration, item-card, and message-card corrections from the bounded GM/Player audit.
- A separate explicit GM Apply/Ignore wall-damage flow.

<img src="media/ranged-advisory-current.webp" alt="Actual audited preview card with identified advantage and disadvantage sources" width="350">

Hardwipe 0.7.48 shipped with the Ready Set Midi 14.0.10.2 **tested companion**, attached to that release and rebuilt by [`preview/merge-companion.py`](../preview/README.md):
- the cover-bridge build;
- the wall-effects changes;
- removal of reviewed instantaneous areas once the GM decides;
- an ordered expiry of the reaction and bonus-action markers.

Its JavaScript SHA256 is:

```text
AE2B209D700C2B07B0AF49FD512D8B19925BDD692244BED310FC3D8D1E2594C0
```

The first combined build for 0.7.46 was `2A9B6075…`.

The 0.7.41 audit and the Wall Effects preview below used the earlier build `40CBB1E4…`, which lacked the ranged-cover hooks.

The native QA Windows file `scripts/hardwipe-ranged.js` uses CRLF line endings; its SHA256 is:

```text
C4614DC76ABC87D465A998C2FF45D9444945454CB20EA9CF9B2144D4962F4AA0
```

Git normalizes that file to LF without changing its code. The repository blob SHA256 is `3F40B1099E17CB3CD0D146F28BE4B29D4CE328BA20DCF64B2A0ED212B62A1C16`.

The 0.7.41 preview manifest was never published as an installer; its features shipped in **0.7.48** with Ready Set Midi 14.0.10.2.

## Automated checks

Every pull request and every push to `main` runs [`.github/workflows/ci.yml`](../.github/workflows/ci.yml):

- **Unit tests:** `node --test tests/*.test.mjs`.
- **Script parsing:** every file under `scripts/` is parsed as an ES module, and `chat-portraits.js` as a classic script. Plain `node --check file.js` is not used for the modules: on Node 24 it lets a syntax error in a file with `import`/`export` pass unreported.
- **Manifest, language files and paths** ([`.github/scripts/check-module.mjs`](../.github/scripts/check-module.mjs)):
  - every file `module.json` lists exists;
  - every language file parses, and no key is also the start of another key (Foundry would drop the whole file);
  - every `modules/hardwipe-ruleset/…` path in the scripts exists.

  Names must match exactly, case included, because Foundry servers on Linux are case-sensitive.

Run them before pushing, from the repository root, with Node 24:

```bash
node --test tests/*.test.mjs
node .github/scripts/check-module.mjs
```

These checks don't replace runtime verification in Foundry; see the scope below.

## Migrations

Flags carry version fields and every reader tolerates older shapes, so a world never breaks on upgrade. From 0.7.49 the stored data is also brought up to date once: on `ready`, the active GM's client runs every step in [`scripts/hardwipe-migrations.js`](../scripts/hardwipe-migrations.js) newer than the world's recorded version (the hidden world setting `migrationVersion`), then records the module version. Steps are idempotent, run in version order, and a step that fails stops the run with a GM notice and is retried at the next load. `game.hardwipe.migrate({ force: true })` runs every step again. Compendium packs are not touched.

| Version | Step | What it changes |
| --- | --- | --- |
| 0.7.49 | `shield-max` | Shields with Hardwipe HP but no stored maximum get `max: 10`, the value every shield had before maximums were per item. |
| 0.7.49 | `cyberware-flags` | Cyberware items without their state flag (created while Hardwipe was off) become carried, unequipped and unattuned, as new cyberware is. |
| 0.7.49 | `roll-tracker-ends` | Finished Roll Tracker sessions without an end are ended at their last roll. |

Add a step by appending to `MIGRATIONS` with the version it ships in; keep its planner pure and cover it in `tests/migrations.test.mjs`.

## Verification scope

### Wall Effects integration, 2026-10-09

The later local development cohort bundles Walled Regions and adds Normal/Half wall-damage modes. It also corrects native multi-area placement counting and retains placed-area identities with full workflow snapshots disabled. This is a local preview, not a published release or installer update.

Its matching tested Ready Set Midi JavaScript SHA256 is:

```text
40CBB1E42A49565A1EAABE4488B0B9B05E21740A29EC17CB49BB4AB4A201D7FD
```

This hash supersedes the earlier companion hash **for the Wall Effects preview only**. Keep both records with their respective audit scope. Native Foundry 14.367 / D&D5e 6.0.5 GM and Player checks cover normal and half damage, threshold boundaries, private approval, Ignore, stale and duplicate decisions, reload, optical gaps, breaches, grouped undo, multiple origins, overlapping areas, and the existing Spread mode. The geometry suite has 16 passing cases; the production placement-count helper has six passing cases. Emanations and rings remain manual wall-damage cases; a native ring cast verified the warning.

**Superseded in 0.7.46:** emanations and rings now damage walls (an emanation from every point of the caster's space, a ring across its band), and the per-shape defaults offer the damage modes. Native player casts of every dnd5e area shape, GM approval, Ignore, breach, undo and a stale emanation were rechecked; the geometry suite has 20 passing cases. See `_release-audit/area-walls-0.7.46/QA-Report.md`.

### Maker lines and different takes, 0.7.52

Twelve makers gained a style, and every styled maker gained lines and different takes, 196 cards in all (`scripts/hardwipe-maker-lines.js`, `styles/maker-lines.css`). Checked outside Foundry: each of the 219 maker cards, hit and miss, was drawn by the module's own `brandCard` with the module's styles in Chromium and compared pixel by pixel with its approved design; all 438 matched (two differed only in the anti-aliasing of a rotated sticker). The Card list was rendered for a styled maker with a saved Card, one without, an unstyled maker, no maker, and a Card belonging to another maker. **Not yet checked in a Foundry world**: the Card list saving from the item sheet, and the cards under Foundry's own chat styles and Font Awesome glyphs.

### Initiative cards and copies of one NPC, 0.7.51

Checked on Foundry 14.367, D&D5e 6.0.6 and Ready Set Midi 14.0.10.3 in a disposable world: three unlinked tokens of one NPC in a combat with a player character, each rolling its own initiative (D&D5e's group roll off); an Edge reroll on the second copy's card moved that copy and left the first alone, where 0.7.50's lookup picks the first; each card's place, on the GM's and the player's client, and the newest card's order strip matched the combat. 241 unit tests.

### Wall heights from scene levels and the wall type windows, 0.7.50

Checked on Foundry 14.367, D&D5e 6.0.6 and Ready Set Midi 14.0.10.3 in a disposable world, with a GM and a player in separate browsers: cover against a wall on a 0–20 ft level (half on the ground, none with both tokens at 30 ft) and on no level (half at any height), through the companion's engine and Hardwipe's fallback alike; the 0.7.50 upgrade removing planted 0.7.49 heights; wall types created, saved and deleted; custom values applied through Configure cover; the wall editor's height following its Levels field; a player's attack through the wall at half cover. 240 unit tests.

### Release check, 0.7.49

The release merges `main` (Legendary cards, Edge plays and the rest above) with the 0.7.49 work below. The staged release builds were run on Foundry 14.367, D&D5e 6.0.6, Custom D&D 5.6.0 and Ready Set Midi 14.0.10.3, with a GM and a player in separate browsers: signature cards carrying the roll mode scan on ranged and melee attacks, half cover from the companion's engine, unidentified weapons and ammunition keeping their rarity from the player, the Roll rules panel, Edge controls, shield maximum, the NPC Cyberware tab, the weapon sheet's Legendary section, wall top height, the wall types editor and the Card Studio. 238 unit tests.

### Roll rules, wall height, migrations and the NPC sheet, 0.7.49

Runtime-checked in a disposable copy of the QA world on Foundry 14.367, D&D5e 6.0.6 and Ready Set Midi 14.0.10.3, with a GM client and, in the final pass, a player client:

- Crew fire: the GM re-derives the crew, and a forged request naming a stranger is refused.
- NPC sheet with a Cyberware tab once the NPC carries an implant; GM instant install; per-shield maximum HP; the migration runner.
- Wall top height for cover lines and token sight; applying a wall impact is refused after either token changes position or elevation.
- Cover is worked out for each attack and never left on the target.
- Roll rules: the scan saved on player characters' cards and masked for players, shown on melee only when Midi applied a mode; the Turn tab panel with feature modes; the condition rule built from D&D5e's live table.

Known limits: Ready Set Midi's own roll data names every source for anyone reading the console; the character inventory tab raises a harmless ResizeObserver notice, as 0.7.48 did.

### Edge plays, card pass, typed chat and light mode, 0.7.49

Checked on Foundry 14.367, D&D5e 6.0.5 and Ready Set Midi 14.0.10.2 in the disposable QA world, with a GM and two players in separate browsers, each step clicked by the player it belongs to:

- **Reroll** on an NPC's attack confirmed as a hit (keep, take, and a taken reroll that turned the hit into a miss, ruled again by the GM), on a failed spell save, and on a spell's damage after it was applied.
- **Interrupt** used off turn without the Reaction? prompt; **Stabilize** from the picker and from the Downed card; **Execute** from a player's client, and refused on a Legendary Resistance target.
- **Cards and chat:** the initiative, consumable, tool and feature cards; the typed-chat feed with phone texts; light mode across chat, the sheet, the Turn and Cyberware tabs, settings windows and dialogs, with a contrast check over every card.

One reroll in the hit-to-miss check was forced low on the spender's client; every other die was as rolled. Smartphone Widget itself isn't installed in the QA world: its texts were posted in the module's exact message shape. 152 unit tests.

### Turn tab, roll calls and Crew Maneuvers, 0.7.48

Crew Maneuvers were checked on Foundry 14.367, D&D5e 6.0.5 and Ready Set Midi 14.0.10.2 with a GM and two players in separate browsers: Feature Type and subtype, the GM's maneuver types, weapon, activity and card payoffs, a crewmate firing someone else's maneuver through the GM, round and turn expiry, both CREW card styles, and the netlink strip. Not covered: expiry with no GM online, Ready Set Midi's prompt reaction modes, NPC crew, and descriptions with images or tables. See `_release-audit/crew-maneuvers/QA-Report.md`. The Turn tab, roll calls, netlink, comms queue and Cyberware tab redesign were built and checked in earlier local sessions. CI runs the unit tests, script parsing and the module check on every pull request.

### Braindance, 0.7.47

Braindance Suite 0.2.1 was merged into Hardwipe (`scripts/braindance/`, `scripts/hardwipe-braindance.js`, `styles/braindance.css`). It is verified on Foundry 14.367, D&D5e 6.0.5 and the merged Ready Set Midi companion, with separate GM and player clients. The checks covered entering a memory and recovering after a reload, attacks under GM review with BD stamps and Roll Tracker credit, all four echoes with mechanics and their expiry, clue placement and scans on every layer, timeline replay, and an exact rollback of a breach plus Heat. Coexistence with the standalone module was checked too. 45 new unit tests. See `_release-audit/braindance-0.7.47/QA-Report.md`.

### Actual Midi attribution correction, 2026-10-09

The ranged advisory now consumes Ready Set Midi's evaluated `attackRollModifierTracker.attribution` before removing automatic roll-mode changes. It no longer cancels that calculation, inspects actor statuses, treats a conditional expression as truthy, recomputes range/nearby geometry, or invents a generic system-modifier reminder. False conditions and absent attribution produce no box. Manual options, keyboard choices, and native dialog buttons remain authoritative. Older guessed advisories are hidden.

Native GM/Player checks exercised no-source silence, false and true conditional flags, named active-effect attribution, combined advantage/disadvantage, suppression, unlabelled native modes, explicit and dialog choices, required GM approval with unchanged HP, and melee-to-Thrown-to-melee restoration. The long-range fixture returned no Midi attribution in this configuration; its box remained hidden. Thrown mode cannot borrow a calculation made for melee. Source labels stay local to the rolling client and disappear after reload.

Six pure adapter tests and the existing sixteen wall-geometry tests pass. All 118 JavaScript entry files checked pass syntax validation; six placement-count helper checks pass. The current native advisory screenshot replaces the earlier guessed-source image. The older sixteen-case advisory audit describes superseded inference behavior and must not be used as acceptance for this implementation.

### Earlier preview audit

The audited cohort has source checks and disposable Foundry GM/Player runtime evidence for the exercised workflows. Its earlier advisory checks are superseded by the actual-attribution correction above. This is bounded verification, not an assertion that every module combination or possible scenario passes.

The original 0.7.40 publication records **11 checks** and a restart/redraw of **202 messages**. Keep that historical release evidence separate from the later preview audit.

Screenshots across these guides come from actual synthetic Foundry scenes. Older captures illustrate unchanged presentation; current preview captures are labeled. [Media notes](Media.md) records their provenance.
