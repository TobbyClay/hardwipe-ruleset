// Only the title, activity choice and validated portrait come from the sheet.
import { escapeHTML as esc } from "./hardwipe-state.js";
import { buckle, idolLogo, mark, rescueEmblem, roundMark } from "./player-art.js";

const print = (cut, html) => `<div class="hw-pc-print" data-cut="${cut}">${html}</div>`;
const title = text => `<div class="hw-pc-title">${esc(text)}</div>`;
const label = text => `<div class="hw-pc-label">${esc(text)}</div>`;
const art = source => `<div class="hw-pc-art" data-art="${source}" aria-hidden="true"></div>`;
const icon = glyph => `<svg class="hw-pc-glyph" viewBox="0 0 32 32" aria-hidden="true">${mark(glyph)}</svg>`;

const decal = name => `<div class="hw-pc-decal" data-decal="${name}" aria-hidden="true"></div>`;

// The counters, order slips and menus quote the actual trigger or cost in the price column.
function truck({ key, title: name }) {
  const heading = title(name);
  const sign = `<div class="hw-pc-sign">${decal("food-truck")}<div>Miller’s<span>FOOD TRUCK</span></div></div>`;
  const row = (dish, cost) => `<div class="hw-pc-order"><span>${dish}</span><i></i><span>${cost}</span></div>`;
  const board = rows => `<div class="hw-pc-menu">${rows.map(pair => row(...pair)).join("")}</div>`;
  const ribbon = text => `<div class="hw-pc-ribbon">${text}</div>`;
  const special = (image, dish, note) => `<div class="hw-pc-dish">${art(image)}<div>${dish}<span>${note}</span></div></div>`;
  switch (key) {
    case "Rhythm":
      return print("combo", sign + heading + ribbon("The three-hit combo") +
        board([["01   Starter", "Hit"], ["02   Double up", "Hit"], ["03   Extra crispy", "AC +5"]]) +
        special("hotdog", "Triple stack", "Same target"));
    case "Primal Companion":
      return print("kitchen", sign + label("Kitchen copy   •   D38t") + heading +
        board([["1 × Command", "Bonus action"], ["1 × Strike order", "Trade attack"]]) +
        '<div class="hw-pc-ticket-end">PICK UP AT WINDOW <span>03</span></div>');
    case "Ranger's Companion":
    case "Beast Master":
      return print("dispatch", sign + decal("robot-antennas") + heading + ribbon("D38t  •  Curbside pickup"));
    case "Natural Explorer":
    case "Ranger":
      return print("route", sign + heading + label("Today’s truck route") +
        `<div class="hw-pc-road">${art("street")}<svg viewBox="0 0 260 81" aria-hidden="true">
        <path d="M10 63H57L90 28H150L169 52H223L242 15" fill="none" stroke="#ffdf68" stroke-width="4" stroke-dasharray="7 3"/>
        <g fill="#ef513a" stroke="white" stroke-width="3"><circle cx="10" cy="63" r="6"/><circle cx="150" cy="28" r="6"/><circle cx="242" cy="15" r="6"/></g></svg>${decal("food-truck")}</div>`);
    case "Tough":
      return print("nutrition", sign + heading + label("Nutrition facts") +
        board([["Serving size", "1 level"], ["Maximum HP", "+2"]]));
    case "Resourceful":
      return print("breakfast", sign + ribbon("All-day breakfast") +
        special("ramen", "House noodles", "Long rest") + heading + row("Inspiration", "On the house"));
    case "Crusher":
      return print("smash", sign + heading + art("burger") +
        '<div class="hw-pc-special">5 FT<span>push</span></div>' + ribbon("Double smashburger"));
    case "Deft Explorer":
      return print("catering", sign + ribbon("Mobile catering") + heading +
        board([["Canny", "Expertise"], ["Languages", "Included"]]));
    case "Favored Enemy":
      return print("tab", sign + label("Regulars   /   Open tab") + heading +
        board([["Tracking", "Adv."], ["Recall", "Adv."]]));
    case "Favored Foe":
      return print("butcher", sign + special("grill", "Chef’s cut", "Mark on hit") + heading +
        board([["Extra damage", "1st hit"], ["Hold order", "Concentrate"]]));
    case "Guild Membership":
      return print("loyalty", sign + heading + label("Regulars club   /   Member pass") +
        `<div class="hw-pc-punch">${["star","star","star","star","ticket"].map(icon).join("")}</div>`);
    case "Guild Artisan":
      return print("supply", sign + label("Wholesale   •   Supplier copy") + heading +
        board([["Vendor", "F. Miller"], ["Trade", "Food service"]]) + ribbon("Trade account"));
    case "Fighting Style: Defense":
      return print("sides", sign + ribbon("Add a side") + heading + special("fry", "Armor fries", "+1 AC"));
    case "Fighting Style":
      return print("season", sign + label("Choose your seasoning") + heading +
        '<div class="hw-pc-spice"><span>Mild</span><span>Hot</span><span>Inferno</span></div>' + row("House style", "Pick one"));
    case "Versatile":
      return print("coupon", sign + label("One per customer") + heading + ribbon("Good for 1 origin feat"));
    case "Skillful":
      return print("choice", sign + heading + label("Build your own") + special("tacos", "Street tacos", "Pick one") +
        row("Proficiency", "× 1"));
    default:
      return print("receipt", sign + art("truck") + label("Customer copy") + heading);
  }
}

function bot({ key, title: name }) {
  if (key === "Primal Bond") return print("link",
    `<div class="hw-pc-sync">${decal("food-truck")}<div>◂ • • • ▸<br>+ PB</div>${decal("robot-antennas")}</div>` +
    title(name) + label("Miller   /   D38t   •   Linked"));
  if (key === "Charge") return print("charge", decal("robot-leg") + label("D38t   /   Drive") + title(name) +
    '<div class="hw-pc-meter"><span>0</span><span>10</span><span>20 FT +</span></div>');
  return print("impact", label("D38t   /   Reach 5 ft") + decal("armor-punch") + title(name));
}

// Yarrow's copy of the HR archive. The winged office stamp is drawn at card resolution.
const financeMark = `<svg class="hw-pc-finance" viewBox="0 0 80 44" aria-hidden="true">
  <path fill="#f32941" d="M0 1h80L64 21H50L40 44 30 21H16Z"/>
  <path fill="#fff" d="M7 5h30l2 6h-7l5 13h-5L25 11H12Zm66 0H43l-2 6h7l-5 13h5l7-13h13Z"/>
  <path fill="#10353b" d="M11 14h13l3 5H15Zm58 0H56l-3 5h12Z"/>
  <path fill="#9affed" d="M37 14h6l-3 19Z"/>
</svg>`;

function claims({ key, title: name }) {
  const heading = title(name);
  const seal = value => `<div class="hw-pc-seal">${value}</div>`;
  const form = (number, division) => `<div class="hw-pc-form">${financeMark}
    <div>TRAUMA TEAM<span>${division}</span></div><span>${number}</span></div>`;
  const ledger = (...entries) => `<div class="hw-pc-ledger">${entries.map(([line,value]) =>
    `<div>${line}</div><div>${value}</div>`).join("")}</div>`;
  const stripe = '<div class="hw-pc-barcode" aria-hidden="true"></div>';
  switch (key) {
    case "Inside Informant":
      return print("void", form("ID–008", "Personnel   /   Staff pass") + art("flight") +
        `<div class="hw-pc-id">${art("finger")}<div>Y. GARBE<span>FINANCE</span>${stripe}</div>${seal("VOID")}</div>` + heading);
    case "Rival Intern":
      return print("notice", form("F–19", "Exit interview") + art("finance") +
        label("Notice of termination") + heading + ledger(["Final payroll", "CLOSED"], ["Access", "REVOKED"]));
    case "Hidden Step":
      return print("redact", form("HR–04", "Off payroll") + art("airlift") + heading +
        '<div class="hw-pc-redact">PAYEE <span></span><br>TRACE <span></span></div>');
    case "Shadow Touched":
      return print("ghost", form("NDA–9", "Confidential") + art("flare") + label("Beneficiary withheld") + heading);
    case "Arcane Recovery":
      return print("credit", form("A/P–07", "Benefits claim") + art("engrave") + heading +
        ledger(["Pay to", "Y. Garbe"], ["Slot credit", "½ level ↑"], ["Settlement", "Short rest"]) +
        `<div class="hw-pc-signoff"><span>Y. Garbe</span>${seal("APPROVED")}</div>` + stripe);
    case "Illusion Savant":
      return print("discount", form("EXP–5", "Expense adjustment") + art("exchange") +
        '<div class="hw-pc-discount">50<span>%</span></div>' + label("Copy fees   /   Time") + heading);
    case "Daisy Chain":
      return print("chain", form("PAY–3", "Linked accounts") + art("server") +
        '<div class="hw-pc-chain"><span>01</span><b></b><span>02</span><b></b><span>03</span></div>' + heading);
    case "Improved Minor Illusion":
      return print("double", form("GL–02", "Double entry") + art("division") + heading + ledger(["Audio", "DR"], ["Video", "CR"]));
    case "Cantrip Formulas":
      return print("transfer", form("TR–03", "Internal transfer") + art("grid") + heading +
        ledger(["Transfer out", "01 cantrip"], ["Replacement", "01 cantrip"]) + label("Effective after long rest"));
    default: {
      const [cut, source, number, note] = {
        "Powerful Build": ["freight", "cargo", "FT–40", "Freight allowance"],
        "Speech of Beast and Leaf": ["relay", "club", "PR–10", "External relations"],
        "Firbolg": ["bio", "finger", "HR–12", "Employee record"],
        "Firbolg Magic": ["books", "grid", "GL–28", "Dual accounts"],
        "School of Illusion": ["books", "eye", "GL–11", "Parallel books"],
        "Wizard": ["file", "finance", "HR–05", "Qualifications"],
        "Spellcasting": ["funds", "exchange", "FP–03", "Allocated funds"]
      }[key] ?? ["file", "led", "HR–12", "Personnel file"];
      return print(cut, form(number, note) + art(source) + label("Y. Garbe   /   Finance") + heading + stripe);
    }
  }
}

const shots = {
  "Seeking Arrow":    ["track", "seeking-round", "DEX", "Track"],
  "Shadow Arrow":     ["shutter", "eye", "WIS", "5 ft vision"],
  "Banishing Arrow":  ["missing", "flare", "CHA", "Exile"],
  "Beguiling Arrow":  ["ace", "cards", "WIS", "Charm"],
  "Bursting Arrow":   ["blast", "weld", "10 FT", "No save"],
  "Enfeebling Arrow": ["drain", "grid", "CON", "½ damage"],
  "Grasping Arrow":   ["wire", "alley", "−10 FT", "Snare"],
  "Piercing Arrow":   ["bore", "train", "DEX", "30 × 1 ft"]
};

function gunn({ key, title: name }) {
  const heading = title(name);
  const shot = shots[key];
  if (shot) {
    const [cut, source, check, tag] = shot;
    const stamp = `<div class="hw-pc-tag">${check}</div>`;
    const line = label(tag);
    const scene = art(source);
    switch (cut) {
      case "track": return print(cut, scene + stamp + heading);
      case "shutter": return print(cut, line + scene + stamp + heading);
      case "missing": return print(cut, heading + scene + stamp + line);
      case "ace": return print(cut, scene + stamp + heading + line);
      case "blast": return print(cut, scene + stamp + line + heading);
      case "drain": return print(cut, scene + heading + '<div class="hw-pc-battery"></div>' + stamp + line);
      case "wire": return print(cut, scene + '<div class="hw-pc-wire" aria-hidden="true">× × × × × × × × × ×</div>' + heading + stamp + line);
      case "bore": return print(cut, heading + scene + '<div class="hw-pc-bore" aria-hidden="true">◉　◉　◉</div>' + line + stamp);
    }
  }
  // Equipment, perks, and contacts are field notes, separate from the ammunition packaging.
  const [cut, source, gear, tag] = {
    "Fighter": ["kit", "tools", "kevlar-vest", "Combat training"],
    "Criminal": ["record", "wheels", null, "Getaway"],
    "Criminal Contact": ["radio", "cctv", null, "Private line"],
    "Relentless Endurance": ["last", "plate", null, "1 HP  /  Long rest"],
    "Second Wind": ["pulse", "smoke", null, "1d10 + level"],
    "Menacing": ["record", "skull", null, "Intimidation"],
    "Savage Attacks": ["kit", "fight", "switchblade", "Critical  /  +1 die"],
    "Action Surge": ["surge", "stormy", null, "Extra action"],
    "Bodycount": ["tally", "stalker", null, "Edge  /  30 ft"],
    "Arcane Archer": ["gunsmith", "magnum", null, "Custom work"],
    "Arcane Archer Lore": ["kit", "tools", "mechanical-arm", "Workbench"],
    "Arcane Shot": ["mag", "rounds", null, "1 shot  /  Turn"],
    "Arcane Shot Options": ["rack", "casings", null, "Shared pool"],
    "Fighting Style": ["kit", "fight", "metal-hand", "Training"],
    "Fighting Style: Archery": ["range", "marksman", null, "+2  /  Ranged"],
    "Sharpshooter": ["range", "scope", null, "−5 hit  /  +10 damage"],
    "Darkvision": ["nv", "nightvision", null, "60 ft"],
    "Half-Orc": ["record", "trails", "skull-ring", "Origin"],
    "Age": ["bench", "trails", "stopwatch", "Time served"],
    "Five-Finger Discount": ["kit", "tools", "metal-hand", "STR  /  Disarm"],
    "Return to Sender": ["range", "stormy", "shield-reflect", "INT  /  Redirect"],
    "Rain Check": ["last", "night", "stopwatch", "1 minute"],
    "Liquidation Sale": ["tally", "train", "bullet-impacts", "Breach"],
    "Insufficient Funds": ["pulse", "hood", "cyber-eye", "CON  /  Disable"]
  }[key] ?? ["bench", "tools", "revolver", "Custom work"];
  const emblem = gear ? decal(gear) : "";
  if (cut === "surge") return print(cut, art(source) +
    '<div class="hw-pc-flash" aria-hidden="true">+1</div>' + label(tag) + heading);
  if (cut === "pulse" && !gear) return print(cut, art(source) +
    '<svg class="hw-pc-trace" viewBox="0 0 240 72" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="3" d="M0 42h38l8-7 6 7h22l5-14 9 33 9-58 7 49 6-10h9l7-8 6 8h24l6-15 8 33 8-55 8 48 7-11h10l8-8 7 8h22"/></svg>' + label(tag) + heading);
  if (cut === "tally" && !gear) return print(cut, art(source) +
    '<svg class="hw-pc-kills" viewBox="0 0 70 64" aria-hidden="true"><path d="M8 7l5 48M25 2l4 56M38 7l4 48M51 3l5 55M1 58 66 5" stroke="currentColor" stroke-width="5"/></svg>' + heading + label(tag));
  if (cut === "rack") {
    const rounds = Object.keys(shots).map(key => `<svg class="hw-pc-glyph" viewBox="0 0 32 32">${roundMark(key)}</svg>`);
    return print(cut, art(source) + emblem + label(tag) + heading +
      `<div class="hw-pc-armory" aria-hidden="true">${rounds.join("")}</div>`);
  }
  if (cut === "radio") return print(cut, art(source) + label(tag) + emblem +
    '<svg class="hw-pc-signal" viewBox="0 0 160 42" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="3" d="M0 21h10l3-4 3 8 4-16 5 24 4-12h4l4-7 3 14 3-11 3 4h12l2-8 3 14 4-24 4 36 4-30 4 21 4-13 2 5h9l4-9 4 13 3-6h13l3-11 5 23 4-15 3 6 4-4 4 2h19"/></svg>' + heading);
  if (cut === "tally") return print(cut, art(source) + emblem + heading + label(tag));
  return print(cut, art(source) + emblem + label(tag) + heading);
}

const moves = {
  "Brawler": ["brawl", "拳", "Brawler", "tattoo"],
  "Clinch": ["grab", "掴", "Brawler", "war"],
  "Tiger Drop": ["counter", "虎落とし", "Brawler   /   Counter", "tiger"],
  "Perfect Tiger Drop": ["finisher", "極", "Brawler   /   Dragon", "warrior"],
  "Rush": ["rush", "速", "Rush", "kabukicho"],
  "Quickstep": ["quick", "瞬", "Rush   /   10 ft", "alleyway"],
  "Last Train": ["train", "終電", "Rush   /   15 ft", "gate"],
  "Beast": ["beast", "獣", "Beast", "skeleton"],
  "Street Weapons": ["street", "武器", "Beast", "golden"],
  "Essence of the Bicycle": ["cycle", "極", "Beast   /   Impact", "bike"],
  "Nice Shot. My Turn.": ["quick", "返", "Return   /   1 ki", "sakura"],
  "The Jacket Comes Off": ["jacket", "覚醒", "Dragon", "tattooback"],
  "Dragon Style": ["dragon", "龍", "Dragon   /   1 min", "dragon"],
  "Changing Styles": ["switch", "型", "Brawler  /  Rush  /  Beast", "dotonbori"],
  "Signature Moves": ["finisher", "極", "Signature moves", "storm"],
  "Living Legend": ["dragon", "伝説", "Legend", "samurai"],
  "Unbreakable Spirit": ["reveal", "魂", "Fighting spirit", "penance"],
  "Blind Fighting": ["grab", "眼", "10 ft", "skeleton"],
  "Breath of the Dragon": ["dragon", "龍", "Dragon   /   DEX", "dragon"],
  "Deflect Bullets": ["counter", "返", "Reaction", "wave"],
  "Patient Defense": ["grab", "守", "Dodge   /   1 ki", "tattoo"],
  "Rush Combo": ["rush", "連打", "Combo   /   1 ki", "ring"],
  "Rush Attack": ["train", "撃", "Bonus attack", "canal"],
  "Step of the Wind": ["quick", "風", "Dash   /   Disengage", "wave"],
  "Unarmed Strike (Monk)": ["brawl", "拳", "Strike", "fight"],
  "Martial Arts": ["counter", "拳", "Bonus strike", "dragonlord"],
  "Ki": ["reveal", "気", "Focus", "oni"],
  "Draconic Disciple": ["finisher", "威", "Dragon", "dragon"],
  "Way of the Ascendant Dragon": ["dragon", "龍", "Street Fighter", "wavefight"],
  "Unarmored Defense": ["grab", "守", "Unarmored", "warrior"],
  "Monk": ["reveal", "仁義", "Street fighting", "lantern"],
  "Athlete": ["rush", "跳", "Footwork", "isezakicho"]
};

function dragon({ key, title: name }) {
  const [cut, kanji, tag, image] = moves[key] ?? ["reveal", "仁義", "Street fighting", "lantern"];
  const brush = `<div class="hw-pc-kanji" lang="ja" aria-hidden="true">${kanji}</div>`;
  const hit = {
    "Unarmed Strike (Monk)": "punch-blast", "Deflect Bullets": "shield-reflect"
  }[key];
  let background = art(image);
  if (cut === "switch") background = art("tattoo") + background + art("skeleton");
  if (cut === "jacket") background = art("kabukicho") + background + art("dragon");
  return print(cut, background + (hit ? decal(hit) : "") + brush + label(tag) + title(name));
}

function stagePhoto(portrait) {
  return portrait ? `<img class="hw-pc-photo" src="${esc(portrait)}" alt="">` : "";
}

function beacon({ key, title: name }, choice, portrait) {
  const heading = title(name);
  if (key === "Transformation") {
    const cut = choice === "Justice" ? "justice" : choice === "Protection" ? "protect" : "transform";
    const scene = cut === "justice" ? "weld" : cut === "protect" ? "stormy" : "sky";
    const tag = { justice: "Justice   ★   +10 ft", protect: "Protection   ★   5 ft", transform: "Justice   ★   Protection" };
    return print(cut, art(scene) + stagePhoto(portrait) + buckle + label(tag[cut]) + heading);
  }
  if (key === "Call for Help" || key === "Divine Sense") {
    return print("radar", art("noir") + '<div class="hw-pc-radar"></div>' + label("Signal   /   60 ft") + heading);
  }
  if (key === "First Responder") {
    return print("aid", art("healing-touch") + heading + label("Reaction   ★   5 ft   ★   +5 HP"));
  }
  if (key === "Back Off") return print("repel", art("street") + rescueEmblem(key) + label("WIS   /   60 ft") + heading);
  if (key === "Channel Divinity") return print("halo", art("sky") + buckle + label("Shared charge") + heading);

  const [cut, mark, tag] = {
    "Lay on Hands": ["hands", null, "Healing pool"],
    "Divine Smite": ["smite", null, "On hit   ★   Radiant"],
    "Sacred Weapon": ["weapon", null, "Channel Divinity"],
    "Polearm Master": ["valor", "punch-blast", "Reach   ★   Reaction"],
    "Heavy Armor Master": ["guard", null, "Heavy armor   ★   −3"],
    "Fighting Style: Interception": ["block", null, "Reaction   ★   1d10 + PB"],
    "Divine Health": ["guard", "shining-heart", "Immunity"],
    "Turn the Unholy": ["smite", "lightning-shout", "Channel Divinity"],
    "Channel Divinity: Harness Divine Power": ["weapon", "power-lightning", "Recover a slot"],
    "Spellcasting": ["oath", "power-lightning", "Quickhacks"],
    "Oath Spells": ["guard", "winged-shield", "Always prepared"],
    "Aggressive": ["valor", "sprint", "Bonus action"],
    "Powerful Build": ["block", "armor-punch", "Heavy lifting"],
    "Primal Intuition": ["oath", "cyber-eye", "Two skills"],
    "Fighting Style": ["valor", "shield-bash", "Training"],
    "Folk Hero": ["hands", "winged-shield", "Local hero"],
    "Rustic Hospitality": ["oath", "shining-heart", "Safe shelter"],
    "Orc": ["smite", "fire-punch", "Origin"],
    "Paladin": ["guard", "shield-bash", "Devotion"],
    "Sacred Oath": ["weapon", "winged-shield", "Devotion"]
  }[key] ?? ["oath", "winged-shield", "Devotion"];
  const scene = { hands: "show", smite: "weld", guard: "sky", valor: "stormy", block: "trails", weapon: "flare", oath: "noir" }[cut];
  return print(cut, art(scene) + (rescueEmblem(key) || decal(mark)) + label(tag) + heading);
}

function idol({ key, icon: glyph, title: name }, portrait, choice) {
  const [cut, tag] = {
    "Pass the Mic": ["duet", "Live   ♥   2 per die"],
    "All Eyes on Me": ["spot", "Opening   ✦   10 ft"],
    "Opening Formation": ["dance", "Opening   ✦   30 ft"],
    "Sound Check": ["mix", "Opening   ✦   60 ft"],
    "Opening Act": ["spot", "Opening   ✦   Live"],
    "Stage Presence": ["cover", "On stage"],
    "By Popular Demand": ["ticket", "Backstage pass"],
    "Rallying Mark": ["lock", "Target   ✦   60 ft"],
    "Urgent Orders": ["dance", "Move   ✦   60 ft"],
    "Helpful Word": ["duet", "Help   ✦   30 ft"],
    "Distract": ["spot", "Focus   ✦   30 ft"],
    "Leadership Dice": ["mix", "Live mix"],
    "Battlefield Presence": ["ticket", "Extra attack"],
    "Bewildering Steps": ["dance", "Choreography"],
    "Dancer's Dodge": ["dance", "Follow-up"],
    "Fiery Spirit of Passion": ["spot", "Encore"],
    "Fey Ancestry": ["duet", "Origins"],
    "Skill Versatility": ["mix", "Live mix"]
  }[key === "Opening Act" && ["All Eyes on Me", "Opening Formation", "Sound Check"].includes(choice) ? choice : key] ?? ["cover", "On air   ✦   Live"];
  const photo = stagePhoto(portrait);
  const venue = { duet: "crowd", spot: "show", mix: "club", dance: "stage", ticket: "crowd", cover: "show", lock: "stage" }[cut];
  const stage = cut === "ticket" ? '<div class="hw-pc-admit">ADMIT ONE</div>' :
    cut === "mix" ? '<div class="hw-pc-eq" aria-hidden="true"></div>' : icon(glyph);
  return print(cut, art(venue) + photo + stage + label(tag) + idolLogo + title(name));
}

export function featurePrint(card, portrait, choice) {
  if (card.style === "idol") return idol(card, portrait, choice);
  if (card.style === "beacon") return beacon(card, choice, portrait);
  return { truck, bot, claims, gunn, dragon }[card.style](card);
}
