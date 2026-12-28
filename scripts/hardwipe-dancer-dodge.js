import { dodgeLook, switchLook } from "./hardwipe-looks.js";
import { arrivalWindow } from "./hardwipe-attack-cards.js";
import { MODULE_ID } from "./hardwipe-state.js";

const TYPE = "dancerDodge";
const names = ["Offbeat", "Pirouette", "Can’t Touch This"];

export function isDancerDodge(item) {
  return item?.type === "feat" && item.system?.type?.value === TYPE;
}

export function registerDancerDodge() {
  Hooks.once("setup", () => {
    CONFIG.DND5E.featureTypes[TYPE] = { label: game.i18n.localize("HARDWIPE.Dodge.FeatureType"), subtypes: {} };
  });
  Hooks.on("renderChatMessageHTML", (message, html) => {
    if (!message.isContentVisible || message.type === "usage") return;
    const data = message.flags?.[MODULE_ID]?.dancerDodge;
    if (data) renderDodge(html.querySelector(".message-content"), data, message);
  });
}

// Pick once on the creating client. Every viewer and rerender sees the same pose and portrait path.
export function dodgeSnapshot(actor) {
  const look = dodgeLook(actor);
  const portrait = look?.portrait ?? actor?.img;
  if (!portrait) return null;
  const card = { name: actor.name, portrait, style: Math.floor(Math.random() * names.length) };
  if (look) card.lookId = look.id;
  return card;
}

// The Turn panel already paid for Dodge and handled its status. Never invoke the activity a second time.
export function postDancerDodge(actor) {
  if (!actor.items.some(isDancerDodge)) return switchLook(actor, "dodge");
  const dancerDodge = dodgeSnapshot(actor);
  if (!dancerDodge) return;
  return ChatMessage.implementation.create({
    speaker: ChatMessage.implementation.getSpeaker({ actor }),
    content: game.i18n.localize("HARDWIPE.Turn.Move.dodge.Label"),
    flags: { [MODULE_ID]: { dancerDodge } }
  });
}

// Count opaque, saturated pixels by hue. Ignore shadows, neutral clothing and near-transparent PNG noise.
export function portraitPalette(pixels) {
  const weights = Array(24).fill(0);
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
    const max = Math.max(r, g, b), delta = max - Math.min(r, g, b);
    if (pixels[i + 3] < 128 || max < 65 || delta < Math.max(35, max * 0.45)) continue;
    const hue = max === r ? (g - b) / delta : max === g ? 2 + (b - r) / delta : 4 + (r - g) / delta;
    weights[(Math.round(hue * 4) + 24) % 24] += delta * delta;
  }
  const primary = weights.indexOf(Math.max(...weights));
  if (!weights[primary]) return null;
  let secondary = (primary + 2) % 24;
  for (let i = 0; i < 24; i++) {
    const distance = Math.abs(primary - i);
    if (distance >= 2 && distance <= 22 && weights[i] > weights[secondary]) secondary = i;
  }
  if (weights[secondary] < weights[primary] * 0.12) secondary = (primary + 2) % 24;
  return [`hsl(${primary * 15} 95% 74%)`, `hsl(${secondary * 15} 90% 60%)`];
}

function matchPortrait(svg, url) {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 48;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(image, 0, 0, 48, 48);
    const colors = portraitPalette(ctx.getImageData(0, 0, 48, 48).data);
    if (!colors) return;
    svg.style.setProperty("--hw-dodge-a", colors[0]);
    svg.style.setProperty("--hw-dodge-b", colors[1]);
  };
  // Cross-origin portraits without CORS still display with the design's default palette.
  image.src = url;
}

export function renderDodge(target, data, message) {
  const i = data?.style;
  if (!target || !Number.isInteger(i) || !names[i] || typeof data.name !== "string" ||
      typeof data.portrait !== "string" || !data.portrait || !URL.canParse(data.portrait, document.baseURI)) return;
  const url = new URL(data.portrait, document.baseURI);
  if (!["https:", "http:"].includes(url.protocol)) return;
  const template = document.createElement("template");
  template.innerHTML = card(i, "hwDodge" + foundry.utils.randomID());
  const svg = template.content.firstElementChild;
  svg.style.cssText = "width:100%;height:auto;display:block;pointer-events:none";
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", data.name + " — Dodge — " + names[i] + ". " + svg.querySelector(".rules").textContent);
  const label = svg.querySelector(".actor-name");
  const name = Array.from(data.name.toUpperCase());
  label.textContent = name.length > 28 ? name.slice(0, 27).join("") + "…" : name.join("");
  if (name.length > 13) {
    label.setAttribute("textLength", "390");
    label.setAttribute("lengthAdjust", "spacingAndGlyphs");
  }
  const portrait = svg.querySelector("image");
  const original = Array.from(target.childNodes);
  portrait.addEventListener("error", () => svg.replaceWith(...original), { once: true });
  const duration = 2100;
  const remaining = arrivalWindow(message, "dancerDodge", duration);
  if (remaining > 0) {
    svg.classList.add("hw-dodge-arrival");
    svg.style.setProperty("--hw-dodge-duration", duration + "ms");
    svg.style.setProperty("--hw-dodge-delay", (remaining - duration) + "ms");
  }
  target.replaceChildren(svg);
  portrait.setAttribute("href", url.href);
  matchPortrait(svg, url.href);
}

function card(i, id) {
  const a = `var(--hw-dodge-a, ${["#43f5ff", "#9efff4", "#ff68bb"][i]})`;
  const b = `var(--hw-dodge-b, ${["#fa2fb8", "#578aff", "#ac5aff"][i]})`;
  let seed = 43;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const star = (x, y, s, c) =>
    `<path transform="translate(${x} ${y}) scale(${s})" fill="${c}" d="M0 -1L.12 -.14  .7 0 .12 .14 0 1 -.12 .14 -.7 0 -.12 -.14Z"/>`;
  const use = (t, f = "") => `<use href="#${id}" transform="${t}" ${f}/>`;
  const t = [
    "translate(234 74) rotate(9 240 300) scale(1.15)",
    "translate(127 91) rotate(-13 200 300) scale(1.10)",
    "translate(40 60) rotate(21 310 340) scale(1.85)",
  ][i];
  const ring = (y, r, angle) =>
    `<g class="hw-dodge-ring" transform="translate(369 ${y}) rotate(${angle})" fill="none" stroke="${a}"><ellipse rx="${r}" ry="66" stroke-width="6" style="filter:drop-shadow(0 0 10px ${a})"/><ellipse rx="${r + 24}" ry="74"/><ellipse rx="${r - 12}" ry="61" stroke="white" stroke-width="2"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="750" height="992" viewBox="0 0 750 992">
<defs>
<image id="${id}" preserveAspectRatio="xMidYMin slice" width="439" height="668"/>
<radialGradient id="bg${id}" cx="54%" cy="38%" r="54%"><stop stop-color="${b}"/><stop offset=".55" stop-color="#252456"/><stop offset="1" stop-color="#070b21"/></radialGradient>
<linearGradient id="g${id}" x2="1" y2=".35"><stop stop-color="${a}"/><stop offset=".54" stop-color="white"/><stop offset="1" stop-color="${b}"/></linearGradient>
${[a, b].map((c, k) => `<filter id="f${id}${k}"><feFlood flood-color="${c}"/><feComposite in2="SourceAlpha" operator="in"/></filter>`).join("")}
<pattern id="p${id}" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="1.7" fill="white"/></pattern>
</defs>
<rect width="750" height="992" fill="url(#bg${id})"/>
<path fill="url(#p${id})" opacity=".19" d="M0 0H460L0 490ZM750 200V730H300Z"/>
<g transform="rotate(${[-32, 32, -17][i]} 375 350)">
${Array.from({ length: 29 }, (_, j) => `<path d="M-300 ${rand() * 800}h${rand() * 1250}l-520 ${j % 5 ? 2 : 46}Z" fill="${j % 2 ? a : b}" opacity="${rand() * 0.45}"/>`).join("")}</g>
<g class="hw-dodge-stars">${Array.from({ length: 95 }, () => star(rand() * 750, rand() * 700, rand() ** 3 * 23 + 2, rand() < 0.6 ? a : "white")).join("")}
</g>
${i === 0 ? [1, 0].map((k) => use("translate(" + (-74 + k * -100) + " 5) " + t, `class="hw-dodge-echo" filter="url(#f${id}${k})" opacity=".65"`)).join("") + `<path fill="white" d="M0 473L730 53 0 496Z" style="filter:drop-shadow(0 0 10px ${b})"/>` : i === 1 ? ring(340, 360, -25) : `<path d="M-40 276L625 48 693 50 0 298Z" fill="url(#g${id})"/>`}
${use(t, 'style="filter:drop-shadow(-5px 4px 0 ' + a + ") drop-shadow(6px -2px 0 " + b + ')"')}
${i === 1 ? ring(530, 345, -19) + Array.from({ length: 20 }, () => `<path transform="translate(${rand() * 750} ${390 + rand() * 250}) rotate(${rand() * 150})" d="M0 -28L10 0 0 18 -7 2Z" fill="url(#g${id})"/>`).join("") : i === 2 ? `<path class="hw-dodge-heart" transform="translate(142 313) rotate(-16)" d="M0 37C-78 -14 -19 -46 0 -15C19 -46 78 -14 0 37Z" fill="${a}" stroke="white" stroke-width="5" style="filter:drop-shadow(0 0 17px ${b})"/>` : '<path d="M0 558L337 395 0 568Z" fill="#fff"/>'}
<path d="M0 656L750 565V1050H0Z" fill="#090e24"/>
<path d="M0 660L750 562V585L0 664Z" fill="url(#g${id})"/>
<path d="M0 638L530 581 0 650Z" fill="${a}"/>
<path d="M0 0H750V69H528L506 87H0Z" fill="#080c22"/>
<path d="M0 84H505L528 66H750" stroke="${a}" fill="none" stroke-width="3"/>
<g font-family="Arial" font-weight="bold" fill="white">
${star(53, 48, 23, a)}
<text class="actor-name" x="86" y="57" font-size="26" letter-spacing="5"></text>
<text x="705" y="48" text-anchor="end" font-size="20" letter-spacing="3" fill="${a}">DODGE / 0${i + 1}</text>
<g transform="translate(48 693) rotate(-6.7) skewX(-11)">
<text font-size="23" letter-spacing="5" fill="${a}">DODGE</text>
<text x="-4" y="106" font-family="Impact" font-weight="400" font-size="${[121, 114, 83][i]}" textLength="647" lengthAdjust="spacingAndGlyphs">${names[i].toUpperCase()}</text></g>
<path d="M44 818H706" stroke="${a}" opacity=".55"/>
<g class="rules" font-size="26" font-family="Segoe UI" font-weight="400" fill="#e9efff">
<text x="45" y="857">Until your next turn, attack rolls against you have</text>
<text x="45" y="892"><tspan fill="${a}" font-weight="700">disadvantage</tspan> if you can see the attacker. You</text>
<text x="45" y="927">have <tspan fill="${a}" font-weight="700">advantage</tspan> on Dexterity saving throws.</text><text x="45" y="961" font-size="22" fill="#c0cce9">Ends if you’re incapacitated or your speed drops to 0.</text></g>
</g>
<rect x="10" y="10" width="730" height="972" fill="none" stroke="url(#g${id})" stroke-width="3"/>
</svg>`;
}
