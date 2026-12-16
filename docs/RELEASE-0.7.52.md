# Hardwipe Ruleset 0.7.52

More weapon makers and more cards per maker. The companion stays **Ready Set Midi 14.0.10.3**, attached again.

## New in 0.7.52

**Twelve more makers.** Zetatech, Rostović, Darra Polytechnic, Nokota, Midnight Arms, Sternmeyer, Federated Arms, Dai Lung, Towa Manufacturing, Tsukasa, IEC and Kendachi now have their own attack card, so 23 makers have a style. Weapons that already name one of them switch from the plain card with the name on the bar to that maker's card. Zetatech, Tsukasa, IEC and Kendachi are new in the Manufacturer list.

**Lines and different takes.** Every styled maker now has more cards than its own: 196 in all. Under the weapon's **Manufacturer** on its Details tab, a new **Card** list offers:
- **the maker's card**: the default, the same as before;
- **lines**: the maker's card in another dress (Budget Arms Clearance, Kang Tao Jailbroken, PALE Dormant);
- **different takes**: the card rebuilt around another idea of the maker (a Budget Arms till receipt, a Kabuki knock-off Arasaka hang card, a Zetatech lab poster).

The pick is per weapon and redraws that weapon's cards already in chat. A legendary card still overrides all of them. Outcome colours never change: the verdict and the targets read hit, miss and critical as always.

[Every maker and a sample of takes →](Cards.md#weapon-makers)

## Install

Tested matrix: **Foundry 14.367**, **D&D5e 6.0.6**, **Ready Set Midi 14.0.10.3** (attached).

In Foundry Setup, open **Add-on Modules → Install Module** and paste this manifest URL:

`https://github.com/TobbyClay/hardwipe-ruleset/releases/latest/download/module.json`

The Hardwipe manifest links the matching Ready Set Midi; Foundry offers to install it. For a separate installation use:

`https://github.com/TobbyClay/hardwipe-ruleset/releases/latest/download/ready-set-midi-module.json`

Enable Hardwipe Ruleset, Ready Set Midi, libWrapper, socketlib and DAE. Ready Set Midi replaces standalone Midi-QOL and Ready Set Roll. Keep those disabled, along with standalone Walled Regions, Walled Templates and Braindance Suite.

**Upgrading from 0.7.51:** update Hardwipe; Ready Set Midi 14.0.10.3 is unchanged. Nothing in the world changes on load; every weapon keeps its maker's own card until you pick another under Card. Coming from 0.7.49 or earlier, read the [0.7.50 notes](RELEASE-0.7.50.md) first.

Each ZIP contains its module-named root folder, which belongs under your Foundry User Data `Data/modules` folder.

## Verification

- **Automated:** 245 unit tests pass, every script parses as a module, and the manifest, language files and paths check out.
- **Cards, outside Foundry:** all 219 maker cards, hit and miss, were drawn by the module's own card code and styles in Chromium and matched their approved designs pixel for pixel (two differed only in the anti-aliasing of a rotated sticker).
- **Card list, outside Foundry:** rendered for a styled maker with and without a saved Card, an unstyled maker, no maker, and a Card belonging to another maker.
- **Not yet checked in a Foundry world:** saving the Card list from the item sheet, and the cards under Foundry's chat styles and Font Awesome glyphs.
