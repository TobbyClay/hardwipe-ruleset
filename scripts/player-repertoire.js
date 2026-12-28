import { MODULE_ID } from "./hardwipe-state.js";

// The sheets contain both doubled spaces and macrons. Keep matching exact after normalization.
const roster = new Map([
  ["frederick miller", "truck"], ["d38t", "bot"], ["yarrow garbe", "claims"],
  ["starshine", "beacon"], ["john gunn", "gunn"], ["ryoko yamada", "dragon"]
]);

export function isIdolName(name) {
  return typeof name === "string" && /^z[𖹭♥♡❤]\uFE0F?ey$/iu.test(name.trim());
}

export function styleFor(actor) {
  if (!actor || actor.limited || actor.pack) return;
  const name = actor.name?.normalize("NFD").replace(/\p{M}/gu, "").trim().replace(/\s+/g, " ").toLowerCase();
  const style = isIdolName(name) ? "idol" : roster.get(name);
  if (style && actor.type === (style === "bot" ? "npc" : "character")) return style;
}

export const opening = {
  "All Eyes on Me": "Chosen creatures within 10 ft, including you, gain temporary HP equal to your CHA modifier + PB.",
  "Opening Formation": "One willing ally within 30 ft who can see or hear you moves up to half their speed without provoking opportunity attacks.",
  "Sound Check": "Once everyone has rolled, two willing crew members within 60 ft who can hear you swap initiative positions. You can be one of them."
};
export const modes = {
  Justice: "+10 ft speed. Once per turn on a hit, add your CHA modifier in weapon damage if the target damaged someone else since the end of your last turn.",
  Protection: "Shield Block for a creature within 5 ft. Apply its resistances, then your shield. You take the remainder. First reduce the damage by your CHA modifier on every Shield Block for yourself or someone else. Forearm Block counts as a shield."
};

// Public cues only. Never import a GM description or a biography into a posted card.
const common = {
  "Age": ["clock", "Personal record • check your background for age and history.", "Date of Birth"],
  "Darkvision": ["eye", "60 ft • dim light becomes bright. Darkness becomes dim and monochrome.", "Low-Light Optics"],
  "Skill Versatility": ["switch", "Two additional skill proficiencies."],
  "Skill Expert": ["badge", "One ability increase, one proficiency and expertise in a proficient skill."],
  "Fighting Style": ["target", "Use the style selected on your sheet."],
  "Powerful Build": ["lift", "Count as one size larger for carrying, pushing, dragging and lifting."],
  "Spellcasting": ["chip", "Use the programs, slots and save DC on your Quickhack sheet.", "Quickhacks"],
  "Human": ["badge", "Origin record • see individual traits."],
  "Half-Orc": ["fist", "Low-light optics, intimidation training and a last chance to stay on your feet.", "Street Tough"],
  "Orc": ["fist", "Carry heavier loads, close the gap on a threat and draw on two trained skills.", "Heavy Frame"]
};
const idol = {
  "Half-Elf": ["signal", "Two extra skill proficiencies, low-light optics and protection against charm.", "Idol Training"],
  "Warlord": ["flag", "Direct the crew with Leadership Dice and Battlefield Presence.", "Crew Lead"],
  "Dancer's Presence": ["star", "Control the tempo with movement and support.", "Stage Command"],
  "Entertainer": ["mic", "Performance and connections on the road."],
  "Dancer's Grace": ["star", "Aura proficiency or expertise. Unarmored AC without a shield is 10 + DEX + CHA."],
  "Stage Presence": ["star", "Gain Aura proficiency, or expertise if already proficient. With no armor or shield, AC is 10 + DEX mod + CHA mod. Installed chrome is not armor. When working a crowd or live transmission, use Aura in place of Persuasion or Deception."],
  "Graceful Entrance": ["signal", "Add CHA to initiative. Unless surprised, move up to half speed. You and creatures within 5 ft at the end gain CHA mod temporary HP."],
  "Opening Act": ["signal", "Free on initiative. Add CHA mod to initiative. Unless surprised, you may move up to half speed. Then choose one opening."],
  "Battlefield Presence": ["flag", "Replace an attack to grant an ally who sees or hears you one extra attack on their next Attack action on their turn. One per ally per round. Expires at the start of your next turn."],
  "By Popular Demand": ["ticket", "Perform nightly for food and lodging. Local fans may recognize you."],
  "Fey Ancestry": ["heart", "Advantage against being charmed. Immune to forced sleep from magical effects.", "Neural Firewall"],
  "Dancer's Dodge": ["heart", "Unarmored and without a shield, use Distract, Helpful Word, Urgent Orders or Rallying Mark as if you spent one die for free. Extra Battlefield Presence attacks still cost dice."],
  "Bewildering Steps": ["steps", "Unlock Distract as a Leadership option."],
  "Distract": ["flash", "Choose a creature within 30 ft. Until your next turn, if it attacks someone else while you are in its attack range, subtract your Leadership roll from its attacks."],
  "Leadership Dice": ["die", "Recover on a short or long rest. Spend up to one die per turn, increasing to two at level 6, three at 11 and four at 17."],
  "Rallying Mark": ["target", "Mark a hostile within 60 ft. Before your next turn, the next ally to roll damage against it adds the Leadership roll and heals for the same amount."],
  "Urgent Orders": ["steps", "An ally within 60 ft who sees or hears you may immediately use their reaction to move up to their speed, max 30 ft, without provoking. Grant the Leadership roll as temporary HP."],
  "Helpful Word": ["mic", "Take the Help action. When aiding an attack, the enemy can be within 30 ft of you if your ally sees or hears you."],
  "Pass the Mic": ["mic", "Bonus action • 1 Leadership Die. The next two crew members within 60 ft to hit each roll a Leadership Die and add it to damage. A damaging Quickhack on a failed save counts. You qualify too. Each extra die spent within your limit adds two people. Ends at the start of your next turn."],
  "Fiery Spirit of Passion": ["fire", "Share your higher save against fear with nearby allies. Once per long rest, cast your special Enthrall with Sanctuary. See details for limits.", "Encore"]
};
const truck = {
  "Ranger": ["map", "Route planning, fieldcraft and companion support."],
  "Beast Master": ["bot", "D38t • companion control and field service.", "Drone Handler"],
  "Guild Artisan": ["ticket", "Trade credentials and supplier connections.", "Food Truck Operator"],
  "Rhythm": ["pulse", "Two melee hits on one target this turn prime your next melee attack against it. Beat AC by 5 to crit before the end of your next turn."],
  "Favored Enemy": ["target", "Advantage on tracking and recalling information about your chosen enemies.", "Know Your Regulars"],
  "Favored Foe": ["tag", "Mark on hit. While concentrating, add your extra damage on the first damaging hit on each of your turns.", "Open Tab"],
  "Natural Explorer": ["map", "Use your favored terrain benefits when tracking and travelling.", "Delivery Routes"],
  "Deft Explorer": ["scan", "Use your Canny expertise and extra languages.", "Streetwise"],
  "Resourceful": ["battery", "Gain Heroic Inspiration when you finish a long rest."],
  "Skillful": ["badge", "One additional skill proficiency."],
  "Versatile": ["switch", "One Origin feat of your choice."],
  "Guild Membership": ["ticket", "Call on fellow vendors for lodging, contacts or representation.", "Vendor Network"],
  "Ranger's Companion": ["bot", "D38t • issue movement and action commands under your companion rules.", "D38t Link"],
  "Primal Companion": ["wrench", "Command D38t as a bonus action or trade an attack to order a strike. See details for repair and replacement.", "Dispatch D38t"],
  "Tough": ["heart", "Maximum HP increases by 2 per character level."],
  "Crusher": ["fist", "Once per turn, move an eligible target 5 ft on a bludgeoning hit. A bludgeoning crit opens it to attacks with advantage."],
  "Fighting Style: Defense": ["shield", "+1 AC while wearing armor."]
};
const bot = {
  "Primal Bond": ["signal", "Add Frederick’s proficiency bonus to D38t’s ability checks and saving throws.", "Operator Link"],
  "Charge": ["steps", "Move at least 20 ft straight toward the target and hit with Hydraulic Strike this turn. Add 1d6 of the same type. Large or smaller targets fall prone."],
  "Beast's Strike": ["fist", "Melee • 5 ft. Use Frederick’s spell attack modifier. On hit, deal 1d8 + 2 + his WIS modifier. Check the approach for Charge.", "Hydraulic Strike"]
};
const claims = {
  "Wizard": ["chip", "Manage prepared programs and available slots.", "Netrunner"],
  "School of Illusion": ["eye", "Alter perceptions, records and sensory evidence.", "Evidence Control"],
  "Rival Intern": ["ticket", "Former Trauma Team employee • see your background contacts."],
  "Firbolg": ["badge", "Bioengineered frame with adaptive camouflage and a wildlife interface.", "Canopy Biotype"],
  "Firbolg Magic": ["chip", "Detect Magic and Disguise Self once each per long rest or with slots. Your disguise can alter apparent height by up to 3 ft.", "Canopy Suite"],
  "Hidden Step": ["eye", "Invisible until your next turn or until you attack, roll damage or force a save. PB uses per long rest.", "Optical Write-Off"],
  "Powerful Build": ["lift", common["Powerful Build"][1], "Cargo Reinforcement"],
  "Speech of Beast and Leaf": ["leaf", "Beasts, plants and vegetation understand you. Gain advantage on Charisma checks to influence them.", "Biosignal Relay"],
  "Arcane Recovery": ["battery", "Once per day after a short rest, recover slots totalling up to half your Netrunner level rounded up. No slot above 5th.", "Expense Recovery"],
  "Illusion Savant": ["ticket", "Halve the time and cost of copying illusion spells.", "Copy Discount"],
  "Improved Minor Illusion": ["switch", "Create both a sound and an image with one Minor Illusion.", "Double Entry"],
  "Cantrip Formulas": ["chip", "After a long rest, swap one Netrunner cantrip from your program library.", "Program Exchange"],
  "Shadow Touched": ["eye", "Invisibility and a chosen spell. Track their free casts separately.", "Off the Books"],
  "Daisy Chain": ["link", "Quickhack • fail by 10 to jump to another target within 30 ft. Repeat on another save crit. Declare Zero-Day before a save once per long rest to lower the threshold to 5."],
  "Inside Informant": ["signal", "Reach out to former colleagues. The GM determines what they know."]
};

const beacon = {
  "Paladin": ["shield", "Protect the crew and uphold your oath.", "Vigilante"],
  "Oath of Devotion": ["star", "Devotion • defend others and hold the line.", "Devotion Protocol"],
  "Folk Hero": ["badge", "The locals know what you did for them.", "Local Hero"],
  "Divine Sense": ["scan", "Sense supernatural presences within 60 ft, excluding total cover."],
  "Call for Help": ["signal", "Bonus action • 1 + CHA mod uses per long rest. Until the end of your next turn, locate every living creature within 60 ft that is Downed, unconscious, frightened or held against its will. Locate whoever caused it if also in range. Sense chrome zombies separately. Works through debris and any wall except Reinforced. Learn locations and conditions only, never identities or allegiance."],
  "Lay on Hands": ["med", "Spend points to restore HP, or 5 points per disease or poison removed."],
  "First Responder": ["pulse", "Reaction • another creature within 5 ft goes Down. Spend 5 Lay on Hands points to restore 5 HP immediately. Keep its new Strike. Further Downs give no Strike until the start of its next turn. Cannot reverse death from a third Strike."],
  "Aggressive": ["steps", "Bonus action • move up to your speed toward a hostile creature you see or hear. Finish closer.", "Close the Gap"],
  "Primal Intuition": ["eye", "Two additional skill proficiencies.", "Field Training"],
  "Rustic Hospitality": ["heart", "Find shelter with ordinary people when it won’t endanger them.", "Safe Houses"],
  "Heavy Armor Master": ["shield", "In heavy armor, reduce qualifying nonmagical physical damage by 3."],
  "Polearm Master": ["blade", "Check the bonus strike and reaction when a foe enters your reach."],
  "Divine Smite": ["bolt", "On a melee weapon hit, spend a spell slot to add radiant damage.", "Overdrive Strike"],
  "Fighting Style: Interception": ["shield", "Reaction • reduce a hit against someone else within 5 ft by 1d10 + PB while wielding a qualifying weapon or shield."],
  "Divine Health": ["med", "Immune to disease.", "Biofilter"],
  "Oath Spells": ["ticket", "Your Devotion programs are always prepared.", "Priority Programs"],
  "Channel Divinity": ["battery", "One shared charge. Recover it after a short or long rest."],
  "Sacred Weapon": ["blade", "Channel Divinity • empower one held weapon for 1 minute."],
  "Transformation": ["star", "Action • Channel Divinity. Choose a weapon you’re holding (guns count) or a cyberarm weapon. For 1 minute, add CHA mod (minimum +1) to its attack rolls. It overheats and sheds 20 ft bright light plus 20 ft dim. Make one optional attack with it as part of this action. Choose the look and one mode. Ends if you go Down or let go. No Heat cost, though witnesses may raise Heat."],
  "Turn the Unholy": ["flash", "Channel Divinity • turn nearby fiends and undead."],
  "Back Off": ["flash", "Action • spend Channel Divinity or end Transformation. One creature within 60 ft that can see or hear you makes a WIS save against your Quickhack DC. Failure: frightened of you for 1 minute. It must spend its turns getting away from you or Dodging. It cannot attack or take reactions. Repeat the save on damage and at each turn’s end, ending on success. Fail the initial save by 10+ and drop everything held. Initial success: half speed until the end of its next turn and no reactions until the start of yours."],
  "Sacred Oath": ["badge", "Devotion • priority programs and Channel Divinity.", "Hero Code"],
  "Channel Divinity: Harness Divine Power": ["battery", "Spend Channel Divinity to recover a slot up to half PB rounded up.", "Power Transfer"]
};
const gunn = {
  "Fighter": ["fist", "Street combat and weapon training.", "Solo"],
  "Criminal": ["mask", "Contacts and underworld access."],
  "Arcane Archer": ["round", "Custom rounds and precision work.", "Gunsmith"],
  "Menacing": ["mask", "Proficiency in Intimidation.", "Bad Reputation"],
  "Relentless Endurance": ["heart", "Once per long rest when reduced to 0 HP without being killed outright, drop to 1 HP instead."],
  "Savage Attacks": ["blade", "On a melee weapon crit, roll one extra weapon damage die.", "Twist the Knife"],
  "Second Wind": ["med", "Bonus action • recover 1d10 + fighter level HP."],
  "Fighting Style: Archery": ["target", "+2 on attack rolls with ranged weapons.", "Sight Alignment"],
  "Action Surge": ["bolt", "Take an additional action on your turn."],
  "Arcane Archer Lore": ["wrench", "Specialist training and a utility cantrip.", "Bench Notes"],
  "Arcane Shot": ["round", "One shot per turn. Recover the shared pool after a short or long rest.", "Specialty Ammunition"],
  "Arcane Shot Options": ["switch", "Select a known round. All options share the same pool.", "Ammo Selection"],
  "Sharpshooter": ["scan", "Ignore half and three-quarters cover and long-range disadvantage. Declare the optional −5 to hit for +10 damage before rolling."],
  "Criminal Contact": ["signal", "Reach a trusted contact through the local underworld."],
  "Bodycount": ["target", "Execute with Edge • chain up to PB visible mooks within 30 ft."],
  "Seeking Arrow": ["map", "DEX • follow a clear path to a target seen in the last minute. Failure reveals its position. Success halves damage.", "Seeking Round"],
  "Shadow Arrow": ["eye", "Psychic hit • failed WIS limits sight to 5 ft until your next turn.", "Blackout Round"],
  "Banishing Arrow": ["cube", "CHA • banished, incapacitated and speed 0 until the end of its next turn.", "Banishment Round"],
  "Beguiling Arrow": ["heart", "Psychic hit • failed WIS charms the target toward an ally within 30 ft until your next turn. Hostile action by that ally breaks it.", "Honeytrap Round"],
  "Bursting Arrow": ["flash", "Force blast • target and everyone within 10 ft. No save.", "Burst Round"],
  "Enfeebling Arrow": ["battery", "Necrotic hit • failed CON halves weapon attack damage until your next turn.", "Brownout Round"],
  "Grasping Arrow": ["link", "Poison • −10 ft speed. First non-teleport movement each turn deals slashing damage. Action to break free with Athletics.", "Razorwire Round"],
  "Piercing Arrow": ["steps", "DEX • 30 ft line, 1 ft wide. Ignore cover. Half damage on success.", "Piercing Round"],
  "Five-Finger Discount": ["lift", "Pull a loose object toward you or disarm on a failed STR save."],
  "Return to Sender": ["switch", "Lightning hit • redirect the next ranged weapon attack on a failed INT save."],
  "Rain Check": ["clock", "Plant the round now. Bonus action to discharge within 1 minute."],
  "Liquidation Sale": ["flash", "Breach an object. Check for shrapnel on the far side."],
  "Insufficient Funds": ["chip", "Lightning hit • failed CON disables one installed region through the target’s next turn."]
};
export const styles = {
  "Changing Styles": ["switch", "Initiative or the start of your turn • switch freely between Brawler, Rush and Beast."],
  "Signature Moves": ["star", "Once per turn across all styles. PB uses per long rest, then 2 ki per use. Separate from mission Heat."],
  "Brawler": ["fist", "Clinch and Tiger Drop • control the space within reach."],
  "Clinch": ["link", "Brawler • use DEX for grapples and shoves. Trying either as part of the Attack action qualifies for your Martial Arts bonus strike."],
  "Tiger Drop": ["fist", "Brawler • reaction + 1 Signature Move when a visible foe within 5 ft misses you in melee. Make an unarmed strike. On hit add a Martial Arts die of bludgeoning and push a Large or smaller foe 10 ft. A miss still costs the use."],
  "Rush": ["steps", "Quickstep and Last Train • move between strikes."],
  "Quickstep": ["steps", "Rush • once on your turn after an unarmed strike, use up to 10 ft of remaining movement without provoking."],
  "Last Train": ["bolt", "Rush • replace an attack and spend 1 Signature Move. Move up to 15 ft of remaining movement without provoking. Up to three different foes passed within 5 ft save DEX against ki DC for half of two Martial Arts dice of bludgeoning. Qualifies for Martial Arts."],
  "Beast": ["lift", "Street Weapons and Essence of the Bicycle • turn scenery into weapons."],
  "Street Weapons": ["wrench", "Beast • proficient with improvised melee weapons as monk weapons. Pick up a loose, unattended object in reach as part of attacking. Bludgeoning 1d6 or 1d8 two-handed, or a higher Martial Arts die."],
  "Essence of the Bicycle": ["wheel", "Beast • 1 Signature Move on an improvised melee hit or unarmed hit against a foe within 5 ft of a solid fixture. Add a Martial Arts die of bludgeoning. Large or smaller foes save STR against ki DC or fall prone."],
  "Nice Shot. My Turn.": ["round", "Level 6 • instead of returning a missile after reducing damage, spend 1 ki to move half speed toward the visible shooter without provoking. Strike unarmed if within 5 ft as part of the same reaction."],
  "The Jacket Comes Off": ["fire", "Level 11 • bonus action for Dragon Style. First use free per long rest, then 3 ki. Tiger Drop and Bicycle add two dice, Last Train deals three, in every style."],
  "Dragon Style": ["fire", "All styles for 1 minute, one Signature Move per turn. On activation and later bonus actions, challenge one visible foe within 30 ft. Within 5 ft it has disadvantage attacking others. A new challenge replaces it."],
  "Living Legend": ["badge", "Level 17 • Unbreakable Spirit, Perfect Tiger Drop and 10 ft blindsight."],
  "Unbreakable Spirit": ["heart", "Regain a Signature Move on initiative if empty."],
  "Perfect Tiger Drop": ["fist", "Brawler or Dragon • counter a melee hit before damage for the usual range, reaction and cost. A successful counter turns the hit into a miss. Otherwise the hit stands."],
  "Blind Fighting": ["eye", "Blindsight within 10 ft."]
};
const dragon = {
  ...styles,
  "Half-Elf": ["signal", "Two extra skill proficiencies and an anti-brainwash implant.", "Street Training"],
  "Monk": ["fist", "Martial Arts, ki and unarmored combat.", "Street Fighter"],
  "Way of the Ascendant Dragon": ["fire", "Draconic Disciple and Breath of the Dragon.", "Dragon Fist"],
  "Like a Dragon": ["fire", "Switch styles and draw from the shared Signature Move pool."],
  "Unarmored Defense": ["shield", "No armor or shield • AC equals 10 + DEX mod + WIS mod."],
  "Martial Arts": ["fist", "An eligible Attack action opens a bonus unarmed strike."],
  "Anti-Brainwash Implant": ["chip", "Advantage against charm. Immune to forced sleep from magical effects."],
  "Athlete": ["lift", "Stand for 5 ft of movement. Climb without extra cost and make running jumps after 5 ft."],
  "Ki": ["battery", "Recover your ki after a short or long rest with the required meditation."],
  "Rush Combo": ["fist", "After the Attack action, spend 1 ki and a bonus action to make two unarmed strikes."],
  "Patient Defense": ["shield", "Spend 1 ki to Dodge as a bonus action."],
  "Step of the Wind": ["steps", "Spend 1 ki to Dash or Disengage as a bonus action. Double jump distance this turn."],
  "Deflect Bullets": ["round", "Reaction • reduce ranged weapon damage by 1d10 + DEX mod + monk level. Check the catch and redirect conditions."],
  "Rush Attack": ["bolt", "After spending ki as part of your action, make a bonus unarmed or monk weapon attack this turn."],
  "Breath of the Dragon": ["fire", "Replace an attack. Choose a 20 ft cone or 30 by 5 ft line. DEX save for half. PB uses per long rest, then 2 ki."],
  "Draconic Disciple": ["mask", "Reroll a failed Intimidation or Persuasion check as a reaction until one succeeds. Choose an elemental damage type for unarmed hits.", "Dragon Training"],
  "Unarmed Strike (Monk)": ["fist", "Check your current style and bonus strike options.", "Unarmed Strike"]
};

const catalogs = { idol, truck, bot, claims, beacon, gunn, dragon };
export const titles = { idol: "Live on stage", truck: "Miller’s food truck", bot: "D38t • field unit", claims: "HR & payroll", beacon: "Devotion rescue squad", gunn: "Gunsmith", dragon: "Ryōko Yamada" };

export function entryFor(style, name) {
  if (!Object.hasOwn(catalogs, style) || typeof name !== "string") return;
  const key = name.replaceAll("’", "'").replace(/^Arcane Shots?: /, "");
  const row = Object.hasOwn(catalogs[style], key) ? catalogs[style][key] : Object.hasOwn(common, key) ? common[key] : null;
  if (!row) return;
  const [icon, cue, title = key] = row;
  return { style, key, title, icon, cue };
}

export function playerEntry(item, actor = item?.actor) {
  const style = styleFor(actor);
  const flags = item?.flags?.[MODULE_ID];
  if (!style || !item || item.system?.identified === false || flags?.itemCover) return;
  if (!["feat", "class", "subclass", "race", "background", "weapon"].includes(item.type)) return;
  const saved = entryFor(style, flags?.playerCard);
  const card = saved ?? entryFor(style, item.name);
  if (!card) return;
  if (item.type === "weapon" && !(style === "bot" && card.key === "Beast's Strike" ||
      style === "dragon" && card.key === "Unarmed Strike (Monk)")) return;
  if (saved && saved.key !== item.name) card.title = item.name;
  return card;
}

// Remember the matched design in the rename itself. Several features share a system identifier.
// Explicit replacements in the GM's batch already supply their *new* key.
export function keepPlayerCard(item, changes) {
  if (!changes.name || changes.name === item.name || item.flags?.[MODULE_ID]?.playerCard) return;
  const card = playerEntry(item);
  const path = `flags.${MODULE_ID}.playerCard`;
  if (card && !Object.hasOwn(changes, path) && !foundry.utils.hasProperty(changes, path)) {
    foundry.utils.setProperty(changes, path, card.key);
  }
}
