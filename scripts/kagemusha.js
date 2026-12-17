import { MODULE_ID } from "./hardwipe-state.js";

// Only these matched parts can share a region. Names and pictures are editable.
const PARTS = {
  "vice": {
    "key": "vice",
    "side": "Left arm",
    "serial": "LA",
    "slot": "arms",
    "job": "Detain"
  },
  "rivet": {
    "key": "rivet",
    "side": "Right arm",
    "serial": "RA",
    "slot": "arms",
    "job": "Disarm"
  },
  "kickstart": {
    "key": "kickstart",
    "side": "Left leg",
    "serial": "LL",
    "slot": "legs",
    "job": "Pursuit"
  },
  "lockdown": {
    "key": "lockdown",
    "side": "Right leg",
    "serial": "RL",
    "slot": "legs",
    "job": "Hold the post"
  }
};
export const FITS = ["Gantry · Full size", "Player fit", "Refit 1", "Full size"];

export function kagemushaPart(item) {
  const id = item?.flags?.[MODULE_ID]?.kagemusha;
  if (item?.type !== "equipment" || !id || typeof id.part !== "string" || !Object.hasOwn(PARTS, id.part)) return null;
  const part = PARTS[id.part];
  if (item.system?.type?.value !== "hardwipe-" + part.slot || !Number.isInteger(id.fit) || !FITS[id.fit]) return null;
  return { ...part, fit: id.fit };
}

// Arguments are fixed frame metadata and escaped display strings, shared with the offline gallery.
export function relicMap(part, region, body){
 // The diagnostic figure faces the viewer. Anatomical left is screen right.
 const left=part.side.startsWith('Left'),arm=part.slot==='arms';
 const [ax,ay]=region.xy,x=left?1024-ax:ax;
 const sign={
  vice:'M8 21V13L15 7H28M8 21V29L15 35H28M34 21V13L27 7M34 21V29L27 35M10 17L17 21 10 25M32 17L25 21 32 25',
  rivet:'M7 9L17 3M11 7L34 35 23 30 8 10M15 14L21 9M8 32H18M8 26H14',
  kickstart:'M6 34L21 20 36 34M6 21L21 7 36 21M15 35L21 29 27 35',
  lockdown:'M7 23H35V36H7ZM12 23V15A9 9 0 0 1 30 15V23M21 27V31'
 }[part.key];
 return `<figure class="hardwipe-implant-doll kg-map" role="img" aria-label="${part.side} highlighted">
 <svg viewBox="0 0 1024 1536" aria-hidden="true"><image href="${body}" width="1024" height="1536"/>
 <path class="kg-glow" d="${region.d}" ${left?'transform="translate(1024 0) scale(-1 1)"':''}/>
 <path class="kg-eyes" stroke="#f02233" stroke-width="17" d="M462 144H562M481 167H543"/>
 <path d="M${x} ${ay}l${left?86:-86} ${arm?-132:125}V${arm?193:1268}" stroke="#89e9bb" stroke-width="10" fill="none"/>
 <circle cx="${x}" cy="${ay}" r="32" fill="#bcffe4" stroke="#0c211e" stroke-width="13"/>
 <g transform="translate(${left?676:45} ${arm?47:1163}) scale(7)">
 <path d="M1 1H34L41 8V41H1Z" stroke="#84bfab" fill="#0b1b19"/>
 <path d="${sign}" stroke="#bafddd" fill="none" stroke-width="3.2" stroke-linejoin="round"/></g></svg></figure>`;
}

// A shop mark punched over the three-node security seal. No SVG IDs, so copies can share a chat log.
export function gangStamp() {
  return `<svg class="kg-tag" viewBox="0 0 138 34" role="img" aria-label="Maelstrom">
    <path fill="#080709" d="M0 11L57 4 43 7 129 0 120 4 138 4 130 20 137 21 87 25 99 27 10 32 22 27 1 30 4 23 0 23 6 15Z"/>
    <g transform="translate(7 8) skewX(-13)" fill="none" stroke="#ff3437" stroke-width="3.3" stroke-linejoin="miter" stroke-miterlimit="3">
      <path d="M3 20L6 2 11 14 18 1 19 18M19 18L29 1 31 18M20 12L34 9M46 1L37 3 36 17 47 14M35 10L44 7M52 0L50 16 60 14M74 0L63 3 70 11 60 17M74 3L89 1M82 1L78 18M91 1L88 17M90 3L101 1 91 9 100 17M104 4L112 1 112 11 102 16ZM115 17L119 0 123 11 130 -1 131 18"/>
    </g>
    <path fill="#ff3437" d="M1 27L22 23 6 30 5 34 4 29ZM20 32L39 26 87 23 59 26 79 26 42 29ZM84 24L132 20 130 22 126 23 125 31 124 24 116 23 114 27 114 24ZM14 7L20 3 18 7ZM104 4L113 1 109 4Z"/>
  </svg>`;
}

// The same skull casting, cut differently around each bank of optics.
export function relicMask(key) {
  const steel = "#dedbca", ink = "#0b0a0c";
  const mirror = shape => shape + `<g transform="translate(120 0) scale(-1 1)">${shape}</g>`;
  const optic = (x,y,r) => `<g transform="translate(${x} ${y}) scale(${r / 10})">
    <circle r="11" fill="#09080a" stroke="#938783" stroke-width="1.4"/>
    <circle r="8" fill="#e20c1c" stroke="#ff4242" stroke-width="1.2"/>
    <circle r="5.7" fill="#760311"/><circle r="4" fill="#ff2327"/><circle cx="-1" cy="-1" r="2" fill="#fff5d7"/>
  </g>`;
  const chain = `<g fill="none" stroke-width="4" transform="translate(0 19) rotate(31)">${Array.from({length:5},(_,i)=>`<rect x="${11*i}" width="16" height="9" rx="4" stroke="#08080a" stroke-width="7"/><rect x="${11*i}" width="16" height="9" rx="4" stroke="#b2aba0"/><path d="M${11*i+5} -1h6" stroke="#f2ede0" stroke-width="2"/>`).join("")}</g>`;
  let crest, eyes, jaw;
  switch (key) {
    case "vice":
      crest = mirror(`<path d="M43 28L21 6 11 1 15 19 24 35 31 38 28 44 12 34 22 50 34 55Z" stroke="${ink}" stroke-width="4"/>
        <path d="M16 9L35 29 22 22 28 34Z" fill="#a5141b"/>`);
      eyes = [[41,32,9],[59,35,11],[79,31,9],[51,20,4],[65,18,5],[38,44,4],[78,44,4]];
      jaw = mirror(`<path d="M30 42L37 55 54 62 58 73 50 74 33 66 26 55Z" fill="${ink}" stroke="${ink}" stroke-width="4"/>
        <path d="M29 47L36 57 48 64 52 61 56 74 35 65 29 58ZM40 48L46 50 46 59ZM48 51L55 53 54 63ZM56 53H59V60Z"/>
        <path d="M36 60L45 65 47 69 37 64Z" fill="#c91321"/>`);
      break;
    case "rivet":
      crest = mirror(`<path d="M7 17L19 1 24 5 23 10 95 61 108 75 89 68 17 17 12 21Z" stroke="${ink}" stroke-width="4"/>
        <path d="M12 16L19 7 20 10 16 15 91 65 21 13ZM18 66L27 55 33 55 23 67Z" fill="#7b6650"/>
        <path d="M17 41L6 31 31 37 37 47Z" fill="#ff7135" stroke="${ink}" stroke-width="3"/>`);
      eyes = [[40,31,6],[46,43,5],[54,25,6],[70,34,15],[83,20,4],[60,46,4]];
      jaw = `<path d="M38 50L46 67 69 72 79 49Z" fill="${ink}" stroke="${ink}" stroke-width="5"/>
        <path d="M41 48L78 51 71 68 48 64Z"/><path fill="${ink}" d="M43 50L74 54 73 57 48 56Z"/>
        <path d="M50 54L53 67M56 54L58 67M62 55L62 70M68 54L66 70" stroke="${ink}" stroke-width="3"/>
        <path d="M57 42L21 75 49 43Z" fill="#ff9a45" stroke="${ink}" stroke-width="2"/>`;
      break;
    case "kickstart":
      crest = mirror(`<path d="M43 25L2 4 15 25 6 23 24 39 13 40 39 49Z" stroke="${ink}" stroke-width="4"/>
        <path d="M10 10L42 28 33 30ZM17 24L39 34 30 35ZM26 38L40 40 42 45Z" fill="#ef1925"/>
        <path d="M27 3L54 20 38 20Z" fill="#aaffde"/>`);
      eyes = [[39,29,6],[48,36,7],[60,40,7],[72,36,7],[81,29,6],[60,20,7]];
      jaw = `<path d="M43 44L57 54 77 43 60 76Z" stroke="${ink}" stroke-width="4"/>
        <path d="M45 50L60 59 72 51 59 69Z" fill="${ink}"/><path d="M68 46L54 57 60 57 52 78 69 54 62 54Z" fill="#aeffdb"/>`;
      break;
    case "lockdown":
      crest = mirror(chain+`<path d="M31 25L21 11 43 14V41H26V26Z" fill="#eab642" stroke="${ink}" stroke-width="4"/>`);
      eyes = [[39,28,6],[53,28,7],[67,28,7],[81,28,6],[45,40,5],[59,40,5],[73,40,5]];
      jaw = `<path d="M32 46L42 43 77 43 88 49 77 70 45 71Z" stroke="${ink}" stroke-width="4"/>
        <path d="M35 47L46 64 74 64 84 47ZM49 66H69V69H49Z" fill="${ink}"/>
        <path stroke="#e3b34e" stroke-width="4" d="M43 49L48 61M51 49L54 61M60 49V61M69 49L66 61M77 49L72 61"/>`;
  }
  return `<svg class="kg-mask" viewBox="0 0 120 80" aria-hidden="true" focusable="false">
    <g fill="#eb1e28"><circle cx="61" cy="37" r="36"/><path d="M2 21L51 31 9 2 45 16 49 0 57 18 87 0 82 11 116 4 88 25 120 31 81 50 117 62 73 60 64 79 37 66 7 74 31 55 1 53 17 42Z"/></g>
    <g fill="${steel}" stroke-linejoin="round">${crest}
    <path d="M31 26L40 10 56 6 75 9 90 21 89 38 83 48 75 50 70 62 54 66 39 50 32 47Z" stroke="${ink}" stroke-width="4"/>
    <path d="M32 25L48 16 59 18 74 15 87 22 85 42 77 48 66 45 60 50 44 46 35 41Z" fill="${ink}"/>
    <path d="M35 26L44 12 63 8 54 14 46 14ZM65 9L73 8 78 16ZM37 40L41 46 49 49 45 52ZM84 40L78 48 71 49 78 52Z" fill="#81776e"/>
    <path d="M29 25L23 55 25 34ZM91 21L98 44 104 52 96 39ZM36 53L20 71 25 61Z" fill="#f52330"/>
    ${jaw}${eyes.map(coords=>optic(...coords)).join("")}
    <path d="M42 8L53 4 64 4 47 10ZM25 49L13 59 19 52ZM93 53L108 59 104 60Z"/>
    </g>
  </svg>`;
}


// Painted steel under the actual Item image. The four motifs follow the functions of the limbs.
function relicBay(key) {
  let art;
  switch (key) {
    case "vice": {
      const teeth = `<path fill="#09090b" stroke="#bfb2a0" stroke-width=".8" d="M-2 -5H205V17L190 3 183 14 173 2 162 11 152 3 142 9 132 3 121 7 105 2 96 7 83 4 73 10 63 4 53 12 41 5 32 14 20 6 10 22 -2 11Z"/>`;
      art = `<circle cx="127" cy="51" r="53" fill="#ae0d20"/>
        <circle cx="127" cy="51" r="45" fill="none" stroke="#ff4250" stroke-width="1.3"/>
        <path d="M10 88L159 5 143 22 195 3 39 90 70 64ZM90 97L170 49 133 82 189 61 116 103Z" fill="#fa1b26" opacity=".72"/>
        <path d="M41 62L175 50 148 57 156 62ZM66 29L193 15 156 24 197 23ZM85 81L172 73 139 78 151 79Z" fill="#160911"/>
        ${teeth}<g transform="translate(200 100) scale(-1 -1)">${teeth}</g>`;
      break;
    }
    case "rivet":
      art = `<path d="M0 36L200 6V12L0 43ZM0 78L200 48V52L0 82Z" fill="#b33a1e"/>
        <g fill="none" stroke="#ed4227"><circle cx="153" cy="39" r="33" stroke-dasharray="2 2"/><circle cx="153" cy="39" r="29"/>
        <path d="M89 39H199M153 0V87M0 52H98" stroke-width="1.6"/></g>
        <g transform="translate(1 -2) rotate(-9 100 50)">
          ${[0,1,2,3,4,5,6,7,8,9,10,11].map(i=>`<path transform="translate(${i*12-4} 0)" fill="#a9856e" d="M4 8H14V11H11L10 26 7 30V11H4Z"/>`).join("")}
        </g>
        ${[[19,15],[43,12],[150,86],[175,81],[190,65]].map(([x,y])=>`<g transform="translate(${x} ${y})"><path d="M-4 4L-10 1 -4 0 -5 -9 1 -5 6 -7 5 -2 11 1 5 5 5 10 0 5 -6 8Z" fill="#9b7864"/><circle r="5.5" fill="#09090b" stroke="#ff683d" stroke-width="1.3"/></g>`).join("")}`;
      break;
    case "kickstart":
      art = `<path fill="#dd1025" d="M-7 26L75 2 32 25 106 4 12 55 33 39 -4 49ZM33 105L206 4 204 28 155 53 185 46 83 98 74 91ZM128 104L205 68 178 86 211 80 184 102Z"/>
       <path fill="#b1f5d6" d="M1 64L78 31 22 62 35 60 0 77ZM21 90L122 49 61 79ZM71 33L151 2 95 31ZM80 100L182 54 108 94Z"/>
       <path d="M-2 6L23 6 7 23M16 77L46 78 30 95M133 75L162 75 146 92M166 62L194 62 178 79" fill="none" stroke="#9affce" stroke-width="4"/>
       <path d="M89 54L24 100M173 54L86 103M0 40L90 0M145 71L185 47" stroke="#fbffe6" stroke-width="1"/>`;
      break;
    case "lockdown": {
      const tether = `<g transform="translate(-9 -5) rotate(29)" fill="none">${Array.from({length:11},(_,i)=>`<g transform="translate(${i*21} 0)"><rect width="28" height="12" rx="6" stroke="#06070a" stroke-width="9"/><rect width="28" height="12" rx="6" stroke="#807763" stroke-width="5"/><path d="M3 2L7 0H21M11 10H20" stroke="#d6cdb3" stroke-width="1.6"/></g>`).join("")}</g>`;
      art = `<path fill="#8a1c17" d="M0 4H200V13H0ZM0 84H200V96H0Z"/>
       <path stroke="#b0873a" stroke-width="7" stroke-dasharray="8 9" d="M0 8H200M0 90H200"/>
       ${tether}<g transform="translate(200 0) scale(-1 1)">${tether}</g>`;
    }
  }
  return `<svg viewBox="0 0 200 100" class="kg-backplate" preserveAspectRatio="none" aria-hidden="true">${art}</svg>`;
}

export function relicHeader(part, fit, name, src, alt, map) {
  return `<div class="kg-cap">
    <div class="kg-head">
      <b><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14.6" fill="none" stroke="currentColor" stroke-width="2"/>
        <path d="M16 31V9M16 24L7 16M16 24L25 16" fill="none" stroke="currentColor" stroke-width="2.3"/>
        <g fill="currentColor"><circle cx="16" cy="9" r="4.2"/><circle cx="8.6" cy="16.2" r="3.8"/><circle cx="23.4" cy="16.2" r="3.8"/></g></svg>Arasaka</b>
      <span>Kagemusha</span><em>${part.serial}</em>
    </div>
    <div class="kg-id">
      <div class="kg-label"><b class="hardwipe-item-title">${name}</b></div>
      <span class="hardwipe-implant-region">${part.side} / ${fit}</span>
    </div>
    <div class="kg-graft">${gangStamp()}${relicMask(part.key)}</div>
  </div>
  <div class="kg-view">${map}<div class="kg-part-photo">${relicBay(part.key)}<img src="${src}" alt="${alt}"></div></div>`;
}

export function relicSignal(part, body) {
  const trace = {
    vice: "M0 8H8L12 1H17L14 8 17 15H12L8 8M39 8H31L27 1H22L25 8 22 15H27L31 8",
    rivet: "M0 9H6L10 2 8 14 14 9H17L21 2 19 14 25 9H28L32 2 30 14 36 9H40",
    kickstart: "M0 12H6L14 3 22 12M15 12L23 3 31 12M24 12L32 3 40 12",
    lockdown: "M0 9H7V3H14V13H19V3H25V13H30V3H35V9H40"
  };
  return `<div class="kg-trigger">
    <div class="kg-signal"><svg viewBox="0 0 40 16" aria-hidden="true"><path d="${trace[part.key]}" stroke="currentColor" stroke-width="2" fill="none"/></svg>
    <span>Relic</span><strong class="hardwipe-gear-activity">${part.job}</strong></div>
    ${body}
  </div>
  <div class="kg-limit"><b>All limbs · 1 per round</b><b>1 per target per fight</b></div>
  <div class="kg-cost">Optional · Chrome only · Outside your turn<br>No action, bonus action or reaction</div>`;
}
