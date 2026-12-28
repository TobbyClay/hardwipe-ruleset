import "../vendor/walled-regions/scripts/module.js";
import { HeatManager } from "./heat.js";
import { HardwipeRules } from "./hardwipe-rules.js";
import { HardwipeSheet } from "./hardwipe-sheet.js";
import { EdgeManager, StrikesManager, DownedManager } from "./hardwipe-state.js";
import { ShieldManager } from "./hardwipe-shields.js";
import { CyberwareManager } from "./hardwipe-cyberware.js";
import { CoverManager } from "./hardwipe-cover.js";
import { AttackReviewManager } from "./hardwipe-attacks.js";
import { registerCoupDeGrace } from "./hardwipe-coup.js";
import { registerCardSettings, registerFallenStamps } from "./hardwipe-attack-cards.js";
import { registerSpellSheetColor } from "./hardwipe-spell-cards.js";
import { registerCardTools } from "./hardwipe-card-tools.js";
import { registerRollTiming } from "./hardwipe-roll-timing.js";
import { registerCardColors } from "./hardwipe-card-colors.js";
import { ShortRestManager } from "./hardwipe-rests.js";
import { registerRestReceipts } from "./hardwipe-rest-receipt.js";
import { registerConcentrationCards } from "./hardwipe-concentration.js";
import { registerCardTheme, registerMessageCards } from "./hardwipe-message-cards.js";
import { RangedAttackManager } from "./hardwipe-ranged.js";
import { registerDamageSync } from "./hardwipe-attack-cards.js";
import { applyNpcSavesDefault, registerNpcSaves } from "./hardwipe-npc-saves.js";
import { registerEffectChoice } from "./hardwipe-effect-choice.js";
import { registerSaveCards } from "./hardwipe-check-cards.js";
import { registerInitiativeCards } from "./hardwipe-initiative.js";
import { registerInitiativeChoice } from "./hardwipe-initiative-choice.js";
import { registerEye } from "./hardwipe-eye.js";
import { registerManufacturers } from "./hardwipe-manufacturers.js";
import { registerLegendary } from "./hardwipe-legendary.js";
import { registerToolCards } from "./hardwipe-tool-cards.js";
import { registerRollTracker } from "./hardwipe-roll-tracker.js";
import { RecapDialog, RollTrackerApp, SessionDialog } from "./hardwipe-roll-tracker-app.js";
import { registerBraindance, initializeBraindance } from "./hardwipe-braindance.js";
import { TurnTracker } from "./hardwipe-turn.js";
import { registerRequests } from "./hardwipe-requests.js";
import { registerComms } from "./hardwipe-comms.js";
import { registerLooks } from "./hardwipe-looks.js";
import { registerDancerDodge } from "./hardwipe-dancer-dodge.js";
import { registerJolt } from "./hardwipe-jolt.js";
import { CrewManager } from "./hardwipe-crew.js";
import { registerEdgePlays } from "./hardwipe-edge.js";
import { registerAreaReposition } from "./hardwipe-area-reposition.js";
import { registerMigrations, runMigrations } from "./hardwipe-migrations.js";
import { RollRules } from "./hardwipe-roll-rules.js";
import { registerLiveConditionRules } from "./hardwipe-condition-rules.js";

export const MODULE_ID = "hardwipe-ruleset";
export const MODULE_TITLE = "Hardwipe Ruleset";

Hooks.once("init", async () => {
  console.log(`${MODULE_TITLE} | Initializing`);

  game.hardwipe ??= {};
  game.hardwipe.heat = HeatManager.api;
  game.hardwipe.edge = EdgeManager.api;
  game.hardwipe.strikes = StrikesManager.api;
  game.hardwipe.downed = DownedManager.api;
  game.hardwipe.shields = ShieldManager.api;
  game.hardwipe.cyberware = CyberwareManager.api;
  game.hardwipe.cover = CoverManager.api;
  game.hardwipe.crew = CrewManager.api;
  game.hardwipe.rules = RollRules.api;
  RollRules.registerEffectConfig();

  ShieldManager.initialize();

  HeatManager.registerSettings();
  HeatManager.registerControls();
  CyberwareManager.registerCategories();
  CoverManager.registerSettings();
  CoverManager.registerControls();
  registerDamageSync();
  registerNpcSaves();
  registerEffectChoice();
  registerSaveCards();
  registerInitiativeCards();
  registerInitiativeChoice();
  registerEye();
  registerManufacturers();
  registerLegendary();
  registerToolCards();
  // Ready Set Midi's retroactive bonus dialog (the + on a roll) wears Hardwipe's dialog style.
  Hooks.on("renderDialogV2", (app, element) => {
    const root = element instanceof HTMLElement ? element : element?.[0];
    if (root?.querySelector?.(".rsm-bonus-dialog")) root.classList.add("hardwipe-dialog", "is-bonus");
  });
  AttackReviewManager.registerSettings();
  RangedAttackManager.registerHooks();
  AttackReviewManager.registerHooks();
  registerCoupDeGrace();
  registerCardSettings();
  registerFallenStamps();
  registerSpellSheetColor();
  registerCardColors();
  registerRestReceipts();
  registerConcentrationCards();
  registerMessageCards();
  registerRollTracker({ App: RollTrackerApp, SessionDialog, RecapDialog });
  registerBraindance();
  TurnTracker.register();
  registerRequests();
  registerCardTools();
  registerRollTiming();
  registerComms();
  CrewManager.register();
  registerDancerDodge();
  registerLooks();
  registerJolt();
  registerEdgePlays();
  registerAreaReposition();
  registerMigrations();
  // Last: pins each Hardwipe card to the dark theme once every renderer has marked it.
  registerCardTheme();

  await foundry.applications.handlebars.loadTemplates([
    "modules/hardwipe-ruleset/templates/heat-hud.hbs",
    "modules/hardwipe-ruleset/templates/heat-config.hbs",
    "modules/hardwipe-ruleset/templates/cyberware-tab.hbs",
    "modules/hardwipe-ruleset/templates/turn-tab.hbs",
    "modules/hardwipe-ruleset/templates/roll-rules.hbs",
    "modules/hardwipe-ruleset/templates/wall-durability.hbs"
  ]);
});

Hooks.once("ready", () => {
  HeatManager.initialize();
  HardwipeRules.initialize();
  CyberwareManager.initialize();
  CoverManager.initialize();
  RangedAttackManager.initialize();
  RollRules.initialize();
  registerLiveConditionRules();
  AttackReviewManager.initialize();
  HardwipeSheet.initialize();
  ShortRestManager.initialize();
  void applyNpcSavesDefault();
  initializeBraindance();
  // Last: the world's stored data is brought up to this version once everything above can read it.
  game.hardwipe.migrate = options => runMigrations(options);
  void runMigrations().catch(error => console.error(`${MODULE_TITLE} | Migrations`, error));
  console.log(`${MODULE_TITLE} | Ready`);
});
