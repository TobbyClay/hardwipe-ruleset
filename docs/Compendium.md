# Starter compendium

[← Overview](../README.md) · [Cyberware](Cyberware.md) · [GM guide](GM.md)

Hardwipe ships three compendium packs in a **Hardwipe** folder: **Hardwipe Cyberware**, **Hardwipe Weapons** and **Hardwipe NPCs**. They are a starting set to drag onto sheets and edit, not a balanced catalogue. Players can browse the two item packs; the NPC pack is GM-only.

> **Draft.** The numbers below are first guesses written against D&D5e 2024 equivalents (an uncommon implant is about as strong as an uncommon magic item). Nothing here has been playtested. Prices are in gp at D&D5e's magic-item rarity bands: common 100, uncommon 500, rare 4,000, very rare 20,000.

## Cyberware

Two packages for each of the ten regions. Each one is Equipment with its **Cyberware: …** category already set, so it lands in the right slot of the Cyberware tab and starts carried: queue the install and rest, or use the GM's bolt. Passive benefits are ordinary transferred Active Effects; anything you press is a D&D5e Activity.

| Region | Package | Rarity | What it does |
| --- | --- | --- | --- |
| Brain | Recall Buffer | Uncommon | +2 to Intelligence checks |
| Brain | Threat Analysis Coprocessor | Rare | Bonus action, 2 per short rest: advantage on attack rolls for 1 round |
| Spine | Gyro Spine | Uncommon | Advantage on Strength saving throws |
| Spine | Load-Bearing Lattice | Common | +1 to Constitution saving throws |
| Torso | Backup Heart | Rare | Bonus action, once per long rest: regain 2d8 + Con hit points |
| Torso | Blood Filter | Uncommon | Resistance to poison damage |
| Arms | Hydraulic Forearms | Uncommon | +2 to Athletics; Piston Punch, 1d8 + Str bludgeoning |
| Arms | Forearm Blades | Rare | Blade Strike, 1d10 + Dex slashing |
| Hands | Grip Pads | Common | Climbing speed equal to walking speed |
| Hands | Smartlink Palms | Uncommon | +1 to ranged weapon attack rolls |
| Legs | Spring Calves | Uncommon | +10 ft walking speed |
| Legs | Impact Dampers | Common | Reaction: reduce falling damage by 3d6 (applied by hand) |
| Eyes | Low-Light Optics | Common | Darkvision 60 ft |
| Eyes | Targeting Optics | Rare | +2 to Perception and passive Perception; Zoom: bonus action, advantage on ranged attacks for 1 round |
| Nervous System | Reflex Booster | Uncommon | +2 to initiative |
| Nervous System | Combat Reflex Suite | Very rare | Two attacks per Attack action (`attacksPerAction` 2, counted on the Turn tab) |
| Audio | Audio Dampers | Common | Can't be deafened |
| Audio | Voice Stress Analyzer | Uncommon | +2 to Insight checks |
| Dermal | Subdermal Plating | Uncommon | +1 to AC |
| Dermal | Heat-Sink Weave | Uncommon | Resistance to fire damage |

The two attack-advantage effects (Threat Analysis, Zoom) use Ready Set Midi's `flags.midi-qol.advantage.attack.*` keys, and they last 1 round. Everything else uses D&D5e's own fields.

## Weapons by maker

One folder per maker, each weapon with its **Manufacturer** already set, so its attack card takes that maker's style. Guns use D&D5e's Firearm property but not Ammunition, so they don't ask for bullets; add Ammunition if your table tracks rounds.

| Maker | Weapon | Damage | Range | Notes |
| --- | --- | --- | --- | --- |
| Arasaka | Kiri-7 Service Pistol | 1d10 piercing | 30/90 | Martial; Vex |
| Arasaka | Tachi Monoblade | 1d8 slashing (1d10 two-handed) | Melee | Finesse, Versatile; Sap; uncommon |
| Militech | M-40 Assault Rifle | 1d10 piercing | 80/240 | Two-handed; Slow; Burst Fire: 10-ft cube, Dex save (DC 8 + Dex + prof), 2d10, half on a save |
| Militech | Bulwark Riot Shield | +2 AC | — | Hardwipe shield with 15 HP instead of 10 |
| Kang Tao | Huoyan Smart Pistol | 1d8 piercing | 40/120 | +1 to hit; Vex; uncommon |
| Tsunami Defense Systems | Shiokaze Marksman Rifle | 1d12 piercing | 150/600 | Heavy, Loading, Two-handed; Slow; rare |
| Budget Arms | Pal-9 Pocket Pistol | 1d6 piercing | 30/90 | Simple, Light; Vex |
| Budget Arms | Snapback SMG | 1d6 piercing | 40/120 | Simple; Nick; Spray: 10-ft cube, DC 12 Dex save, 1d10, half on a save |
| Malorian Arms | Thunderclap .50 Revolver | 2d6 piercing | 40/120 | Heavy; Topple; rare |
| Constitutional Arms | Liberty Pump Shotgun | 2d6 piercing | 15/45 | Two-handed; Push |
| Techtronika | Zvezda Rail Carbine | 2d8 piercing | 100/400 | Heavy, Loading, Two-handed; Push; rare |
| Maelstrom | Chop-Saw | 2d6 slashing | Melee | Heavy, Two-handed; Cleave |
| Maelstrom | Scrap Pistol | 1d8 piercing | 20/60 | Simple; Vex |

PALE and ???? have no weapons yet: they are the campaign's own makers, and their gear is yours to write.

## NPCs

Each NPC carries copies of the pack items above. Their implants are already installed, so the Hardwipe NPC sheet shows a Cyberware tab.

| NPC | CR | AC | HP | Carries |
| --- | --- | --- | --- | --- |
| Street Ganger | 1/2 | 13 | 16 | Pal-9, knife |
| Back-Alley Ripperdoc | 1/4 | 11 | 22 | Pal-9, Voice Stress Analyzer; Patch Up heals 2d4 + 3 |
| Corporate Security Officer | 2 | 15 | 33 | Kiri-7, Bulwark shield (carried), knife, Subdermal Plating; Multiattack |
| Chrome Bruiser | 3 | 14 | 58 | Chop-Saw, Scrap Pistol, Hydraulic Forearms, Low-Light Optics; Multiattack |
| Corporate Tactical Lead | 5 | 16 | 78 | M-40, Kiri-7, Combat Reflex Suite, Targeting Optics, Subdermal Plating; Multiattack |

The AC column includes Subdermal Plating where they have it.

## Editing the packs

The packs' sources are JSON files in `packs/_source/<pack>`, one per document; `packs/<pack>` is the compiled LevelDB that Foundry loads. With Node 24 and Foundry closed:

```bash
npm install            # once: the Foundry CLI
npm run packs          # JSON sources → compiled packs
npm run packs:extract  # compiled packs → JSON sources, after editing in Foundry
```

Commit both. `tests/packs.test.mjs` checks the sources (16-character ids and their keys, every region filled, every weapon's maker styled, NPC implants installed), and CI checks each pack is compiled.
