import { FITS, relicSignal } from "./kagemusha.js";

// Public player reference, also available on owned copies when the GM pack is locked.
const REFITS = {
  "vice": {
    "fits": [
      "Your unarmed strikes deal 1d8. You have advantage on grapples.",
      "Your unarmed strikes deal 1d10. You have advantage on grapples.",
      "Your strikes deal 2d8. A hit grapples the target. Hold one creature at a time."
    ],
    "trigger": "A chromed creature tries to escape your grapple with the Vice.",
    "effect": "The escape attempt fails."
  },
  "rivet": {
    "fits": [
      "Punch for 1d6 or fire a nail for 1d6. Range 30 ft.",
      "Punch for 1d8 or fire a nail for 1d8. Range 30/60 ft.",
      "Punch for 1d10 or fire a nail for 2d6. Range 30/60 ft."
    ],
    "trigger": "A chromed creature within reach attacks you with a chromed arm or hand.",
    "effect": "The attack misses. Nail its hand down. Its speed is 0 until it uses an action to rip free, taking 2d6 damage."
  },
  "kickstart": {
    "fits": [
      "Double your jump distance. Standing up costs 5 ft of movement.",
      "Triple your jump distance.",
      "Triple your jump distance. When you land within 5 ft of a creature, it must succeed on a DC 17 Strength save or fall prone."
    ],
    "trigger": "A chromed creature moves away from you.",
    "effect": "Move up to your speed toward it. This movement provokes no opportunity attacks."
  },
  "lockdown": {
    "fits": [
      "You have advantage against being shoved or knocked prone.",
      "You can’t be knocked prone.",
      "You can’t be moved at all."
    ],
    "trigger": "A chromed creature comes within 5 ft of you or tries to pass you.",
    "effect": "Its movement ends. Its speed is 0 until the end of its turn."
  }
};
const shared = "The wearer chooses whether to trigger the fragment. It costs no action, bonus action or reaction. Only chromed creatures can trigger it, never on the wearer’s turn. All four limbs share one use per round. Each target can trigger the fragment only once per fight.";
const carrying = "Carrying a loose limb requires both hands and reduces speed by 10 ft. It can serve as an improvised weapon. Installation requires a ripper willing to fit relic chrome.";

/** Only substitute the exact published description. Preserve custom rules, links and secrets in their native editor. */
export function refitHTML(part, description, t) {
  if (!part.fit) return "";
  const { fits, trigger, effect } = REFITS[part.key];
  const stock = `<p><strong>${part.side} · ${FITS[part.fit]}</strong></p><p>${fits[part.fit - 1]}</p>`
    + `<p><strong>${part.job}</strong> ${trigger} ${effect}</p><p>${shared}</p><p>${carrying}</p>`;
  if (description !== stock) return "";
  const rows = fits.map((rule, i) => {
    const current = i + 1 === part.fit;
    return `<li${current ? ' aria-current="step"' : ""}>
      <b>${FITS[i + 1]}${current ? `<small>${t("Current")}</small>` : ""}</b><span>${rule}</span></li>`;
  });
  return `<ol class="hw-refits">${rows.join("")}</ol>`
    + relicSignal(part, `<p>${trigger}</p><p>${effect}</p>`)
    + `<details class="kg-notes"><summary>${t("Carry")}</summary><p>${carrying}</p></details>`;
}
