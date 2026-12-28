// A drawing avoids font fallback for the actor's uncommon heart character.
export const idolName = "Z♥ey";
export const idolLogo = `<svg class="hw-pc-logo" role="img" aria-label="${idolName}" viewBox="0 0 99 32" width="99" height="32">
  <g font-family="Arial, sans-serif" font-weight="1000" font-size="32" fill="white" letter-spacing="0">
    <text x="0" y="28">Z</text><text x="54" y="28">EY</text>
    <path fill="#ff4c9d" stroke="white" stroke-width="1.7" d="M37 29C34 26 22 18 22 11C22 2 33 1 37 9C41 1 52 2 52 11C52 18 40 26 37 29Z"/>
  </g>
</svg>`;

// Original 32-unit line icons shared by the sheet, Turn tab and chat header.
const paths = {
  mic: "M11 16V8a5 5 0 0 1 10 0v8a5 5 0 0 1-10 0ZM7 14v2a9 9 0 0 0 18 0v-2M16 25v4m-5 0h10M12 10h3m2 4h3",
  star: "M16 2l4 10 10 4-10 4-4 10-4-10-10-4 10-4ZM5 4l3 3m16 18 3 3",
  badge: "M16 2l12 7v14l-12 7-12-7V9ZM9 16l5 5 9-10",
  flag: "M6 29V4m1 2q5-4 10 0t10 0v12q-5 4-10 0t-10 0",
  signal: "M16 28V16m-3 0a3 3 0 1 1 6 0 3 3 0 1 1-6 0M9 10q-5 6 0 12m14-12q5 6 0 12M6 5q-10 11 0 22M26 5q10 11 0 22",
  ticket: "M3 7h26v6a3 3 0 0 0 0 6v6H3v-6a3 3 0 0 0 0-6ZM20 8v3m0 4v2m0 4v3M9 13h7m-7 5h4",
  heart: "M16 28 5 17C-5 5 11 0 16 10 21 0 37 5 27 17ZM7 16h5l2-3 3 7 2-4h5",
  eye: "M2 16Q16-5 30 16 16 37 2 16ZM10 16a6 6 0 1 0 12 0 6 6 0 1 0-12 0M16 14v2",
  clock: "M4 16a12 12 0 1 1 24 0 12 12 0 1 1-24 0M16 8v9l6 3",
  switch: "M3 10h24l-6-6m8 18H5l6 6",
  lift: "M2 12v8M6 8v16m4-13v10m0-5h12m0-5v10m4-13v16m4-12v8",
  shield: "M16 3 28 7v7q0 10-12 15Q4 24 4 14V7ZM16 8v15m-6-9h12",
  target: "M5 16a11 11 0 1 1 22 0 11 11 0 1 1-22 0M16 2v8m0 12v8M2 16h8m12 0h8m-14 0h.1",
  scan: "M4 11V4h7m10 0h7v7m0 10v7h-7m-10 0H4v-7m-2-5h28M12 11V9h8v2m0 10v2h-8v-2",
  chip: "M7 7h18v18H7Zm6 6h6v6h-6ZM12 3v4m8-4v4m-8 18v4m8-4v4M3 12h4m-4 8h4m18-8h4m-4 8h4",
  med: "M11 3h10v8h8v10h-8v8H11v-8H3V11h8Z",
  steps: "M4 5l11 11L4 27M17 5l11 11-11 11",
  flash: "M15 3l4 9 9-6-4 10 6 4-10 1-3 9-5-8-10 3 6-9-5-6 10 2Z",
  die: "M4 4h24v24H4ZM10 10h1m10 0h1m-6 6h.1M10 22h1m10 0h1",
  fire: "M14 29Q0 25 9 11l3 6Q18 13 15 3q16 10 10 21-2 4-6 5l-2-10Z",
  map: "M3 7l9-4 8 4 9-4v22l-9 4-8-4-9 4ZM12 3v22m8-18v22",
  bot: "M5 10h22v15H5ZM16 4v6m-2-6h4M2 15v6m28-6v6M11 15v3m10-3v3m-8 4h6",
  pulse: "M2 17h7l4-12 6 22 4-10h7",
  tag: "M4 4h12l13 13-12 12L4 16ZM10 10h1",
  battery: "M3 9h23v14H3ZM29 14v4M8 14v4m6-4v4m6-4v4",
  wrench: "M19 4q-8 2-5 11L4 25l3 3 10-10q10 3 11-6l-6 2-4-4Z",
  fist: "M5 16V9q2-4 5-1 1-5 6-2 4-3 6 1 5-1 5 4v9l-5 8H11l-7-9q-2-6 3-5h9v5h-5m-1-11v5m6-7v6m6-5v6",
  leaf: "M7 24C0 6 18 9 28 3c0 17-5 27-21 21ZM4 29l17-17m-9 9h7",
  link: "M13 10l4-4a7 7 0 0 1 10 10l-4 4m-4 2-4 4A7 7 0 0 1 5 16l4-4m2 9 10-10",
  cube: "M16 2 28 9v14l-12 7-12-7V9ZM4 9l12 7 12-7M16 16v14",
  bolt: "M18 2 5 19h10l-1 11 13-17H17Z",
  mask: "M3 6q13 5 26 0l-2 14-11 9-11-9Zm5 8 5 2m6 0 5-2m-11 8h6",
  coin: "M4 16a12 12 0 1 1 24 0 12 12 0 1 1-24 0M21 10h-9v6h8v6h-9m5-15v18",
  cloud: "M8 23C0 23 0 12 8 12 10 1 25 4 24 14c8 0 7 9 0 9ZM10 28h12",
  bell: "M5 23h22l-3-6v-4a8 8 0 0 0-16 0v4ZM16 3v2m-3 22q3 4 6 0",
  blade: "M10 19 23 6l6-3-2 7-13 13M6 16l10 10M4 28l7-7",
  round: "M10 26V12L16 3l6 9v14ZM10 13h12M8 29h16m-10-10v3",
  wheel: "M4 16a12 12 0 1 1 24 0 12 12 0 1 1-24 0M16 4v24M4 16h24M8 8l16 16M8 24 24 8"
};

const inks = { idol: "#ff8fdb", truck: "#cbff80", bot: "#ffe872", claims: "#b5eacb", beacon: "#ffd57c", gunn: "#ff7448", dragon: "#ff4c56" };

export function mark(icon) {
  return `<path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="${paths[icon] ?? paths.badge}"/>`;
}

// Fallback insignia for unillustrated transformations and the Channel Divinity pool.
export const buckle = `<svg class="hw-pc-buckle" viewBox="0 0 200 100" aria-hidden="true" stroke="#241944" stroke-width="3" stroke-linejoin="round">
  <path fill="white" d="M1 22 83 40 100 62 117 40 199 22 176 51 150 59 174 58 154 73 112 80 100 97 88 80 46 73 26 58 50 59 24 51Z"/>
  <path fill="#ffba32" d="M1 22 84 37 100 60 116 37 199 22 176 41 122 55 172 50 148 63 100 80 52 63 28 50 78 55 24 41Z"/>
  <circle cx="100" cy="52" r="37" fill="#fff2a3"/><circle cx="100" cy="52" r="29" fill="#222157"/>
  <path fill="#fc3971" stroke="white" d="M100 23 108 42 129 43 113 57 119 80 100 67 81 80 87 57 71 43 92 42Z"/>
  <path fill="#fff" stroke="none" d="M100 32V52L83 46 95 45Z"/>
</svg>`;

// Full-color emblems shared by the rescue posters and their item icons.
const star = '<path fill="#fff6b1" d="m50 28 5 15 16 1-13 10 4 16-12-9-13 9 5-16-13-10 16-1Z"/>';
const shield = `<path fill="#ffc138" d="M50 4 92 20 86 62 72 81 50 96 28 81 14 62 8 20Z"/>
  <path fill="#f5feff" d="M50 11 84 24 80 58 68 76 50 88 32 76 20 58 16 24Z"/>
  <path fill="#1c46ad" d="M50 17 78 28 74 56 64 70 50 81 36 70 26 56 22 28Z"/>
  <path fill="#58efff" stroke="none" d="M50 19 25 29 29 54 37 68 50 78 40 53Z"/>
  <path fill="#da2555" d="M50 20 63 25 48 70 37 61Z"/>${star}`;
const core = `<path fill="#ffcf63" d="M50 93 13 57Q-6 34 13 16 32 0 50 21 68 0 87 16 106 34 87 57Z"/>
  <path fill="#fb2651" d="M50 82 18 50Q6 32 19 22 32 12 50 34 68 12 81 22 94 32 82 50Z"/>
  <path fill="#a70d42" stroke="none" d="m50 80 3-42 21-14 8 8-8 12Z"/>
  <path stroke="white" fill="none" stroke-width="4" d="M18 36Q20 21 32 25"/>${star}`;
const impact = `<path fill="#ffc345" d="m13 5 66 33-10 9 27 8-20 10L20 80 5 52 24 63 9 29 38 45Z"/>
  <path fill="#fffada" d="M93 7 88 32 47 69 30 52 69 13Z"/>
  <path fill="#59d9fa" d="M90 11 85 30 48 65 41 57Z"/>
  <path fill="#ee315d" d="m35 54 11 10-27 28L8 82Z"/>
  <path fill="#ffc24d" d="m21 37 40 40-5 8-16-13-12-12-14-18Z"/>
  <path fill="#fff" stroke="none" d="m78 1 2 12 13 2-13 2-2 12-2-12-13-2 13-2Z"/>`;
const stop = `<path fill="#df2042" d="M33 95 29 75 8 50Q6 40 16 42L29 54 18 18Q20 11 28 15L39 41 36 9Q40 1 46 8L50 39 55 10Q61 4 65 13L61 42 74 21Q82 16 83 26L72 53 70 69 62 83 63 95Z"/>
  <path fill="#ffdaa0" d="M31 49 43 42 61 44 69 51 65 70 53 82 37 76 23 58Z"/>
  <path fill="#ffb527" d="m29 78 37 1 2 15-37 1Z"/>
  <path fill="#fffded" d="m29 83 37 1 1 5-37 1Z"/>
  <path fill="none" d="M22 30l9-3m7-7 9-1m7 2 10 2m5 7 10 5M25 39l10-3m4-4 10-1m3 1 10 2m3 5 10 5"/>
  <g transform="translate(12 20) scale(.72)">${star}</g>`;
const rescueArt = {
  "Back Off": stop, "Divine Smite": impact, "Sacred Weapon": impact, "Fighting Style: Interception": shield,
  "Lay on Hands": core, "Heavy Armor Master": shield, "First Responder": core, "Oath of Devotion": shield
};
export function rescueEmblem(key) {
  if (!Object.hasOwn(rescueArt, key)) return "";
  return `<svg viewBox="0 0 100 100" class="hw-pc-rescue-art" aria-hidden="true" stroke="#1c1239" stroke-width="2.6" stroke-linejoin="round">${rescueArt[key]}</svg>`;
}

// The same stamped symbols appear in Ammo Selection and on the eight item buttons.
const rounds = {
  "Seeking Arrow": ["#ffb141", "M4 25Q22 27 14 16T27 8M21 3l7 4-3 7M5 21v8M3 25h6"],
  "Shadow Arrow": ["#d69bff", "M2 16Q16 1 30 16 16 31 2 16ZM9 27 23 5M16 10a6 6 0 1 0 1 12"],
  "Banishing Arrow": ["#c8fa71", "M21 26C5 37 1 5 19 5M15 8c-5 9-4 13 1 18M18 16h12m-6-6 6 6-6 6"],
  "Beguiling Arrow": ["#ff7886", "M16 24S1 14 6 9Q10 4 16 10 24 3 26 10 29 14 16 24ZM4 27 28 5M23 4h6v6M4 23v5h5"],
  "Bursting Arrow": ["#ff9056", "M15 2l4 10 10-7-5 11 6 4-10 1-4 10-4-9-9 4 5-9-6-7 10 2ZM5 5 3 3m23 21 3 4"],
  "Enfeebling Arrow": ["#8eecff", "M13 7H4v18h8M20 7h6v6h3v6h-3v6H16M20 2l-7 13h5l-7 15M8 12v8"],
  "Grasping Arrow": ["#ffbf7b", "M3 14 29 20M3 21 29 12M7 9l6 14M21 8l5 17M3 26 13 6M16 26 29 6"],
  "Piercing Arrow": ["#ffecac", "M4 16h24M21 10l7 6-7 6M9 6v6m0 8v6M16 6v6m0 8v6M2 12l4 4-4 4"]
};
export function roundMark(key) {
  if (!Object.hasOwn(rounds, key)) return "";
  const [color, path] = rounds[key];
  return `<path d="${path}" stroke="${color}" stroke-width="2.5" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`;
}

const equipment = {
  "Arcane Archer": "M2 7h24v4H13l-1 6H8L4 26H1L5 13H2Zm14 2h2v4h-3M7 6v7h5M22 4v3M14 8l4-3",
  "Bodycount": "M4 5l4 22M11 5l3 22M18 4l3 22M24 4l4 23M2 27 30 5",
  "Sharpshooter": "M16 6a10 10 0 1 0 0 20 10 10 0 1 0 0-20M2 16h9m10 0h9M16 2v10m0 8v10M15 16h2",
  "Criminal Contact": "M3 5h25l-3 10H9ZM3 6v8l5 1M17 16v6h10m1-5v10M12 21l-4 5M7 19l-4 3",
  "Second Wind": "M2 17h5l4-6 4 15 4-21 3 13h8M5 6h5M7.5 3.5v5",
  "Relentless Endurance": "M5 3h6l2 4h6l2-4h6l2 9-3 17H6L3 12Zm15 6-6 8 6 1-5 8M9 14H7m18 0h-2",
  "Arcane Shot Options": "M4 26V12l3-6 3 6v14Zm9 0V9l3-6 3 6v17Zm9 0V12l3-6 3 6v14ZM2 29h28"
};
const accounts = {
  "Arcane Recovery": "M2 6h28v20H2ZM5 11h10m-10 4h8m-8 6h6m4 0 3 2 8-7M22 10h4",
  "Inside Informant": "M3 5h26v22H3Zm5 16q4-7 8 0M9 13a3 3 0 1 0 6 0 3 3 0 0 0-6 0M19 10h6m-6 5h6m-6 5h4M5 28 27 4",
  "Powerful Build": "M3 9l13-6 13 6v14l-13 6-13-6ZM3 9l13 6 13-6M16 15v14M9 6l14 6v6",
  "Cantrip Formulas": "M6 3h14l6 6v20H6Zm13 0v7h7M9 15h12l-3-3m4 10H10l3 3",
  "Illusion Savant": "M3 7h26v18H3Zm7 15L22 10M10 11v2m12 6v2",
  "Improved Minor Illusion": "M2 6h28v20H2ZM16 6v20M6 11h6m-6 5h4m-4 5h6m7-10h7m-5 5h5m-7 5h7"
};

function itemSymbol(style, key, icon, ink) {
  if (style === "beacon" && (key === "Transformation" || key === "Channel Divinity")) {
    return `<circle cx="24" cy="24" r="21" fill="#21215b" stroke="#ffbd38"/>${buckle}`;
  }
  if (style === "beacon" && key === "Call for Help") {
    return `<circle cx="24" cy="24" r="20" fill="#174091" stroke="#96ffff" stroke-width="3"/>
      <circle cx="24" cy="24" r="11" fill="none" stroke="#96ffff" stroke-width="2"/>
      <path fill="#54edff" d="M24 24 25 4 40 11Z"/><circle cx="15" cy="29" r="4" fill="#ffdc4f"/>
      <circle cx="32" cy="15" r="4" stroke="#fff" fill="#ff4845"/>`;
  }
  const rescue = style === "beacon" && rescueEmblem(key);
  if (rescue) {
    return `<path fill="#faf38a" d="M0 36 48 3v6L0 42Z"/><g transform="translate(4 4) scale(.83)">${rescue}</g>`;
  }
  const paths = style === "gunn" ? equipment : style === "claims" ? accounts : null;
  const symbol = paths && Object.hasOwn(paths, key)
    ? `<path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" d="${paths[key]}"/>`
    : mark(icon);
  if (style === "gunn") {
    const color = Object.hasOwn(rounds, key) ? rounds[key][0] : "#ffd592";
    return `<g stroke="${color}" fill="#1d1512">
      <path d="M1 9 10 1h37v38l-9 8H1Z" stroke-width="2"/>
      <path d="M2 12 12 2h6L2 18Zm28 34 16-16v6L36 46Z" fill="${color}"/>
      <circle cx="24" cy="24" r="19" stroke-dasharray="17 3 3 3" opacity=".62"/>
      <g transform="translate(8 8)" color="${color}">${roundMark(key) || symbol}</g></g>`;
  }
  if (style === "claims") return `<path fill="#fc2c4d" d="M0 0h48v8H20l-5 4H0Z"/>
    <path fill="#aeffec" d="M0 40h14l4 4h30v4H0ZM30 2h5v4h-5zm8 0h7v4h-7Z"/>
    <g transform="translate(8 10)">${symbol}</g>`;
  return `<path fill="${ink}" d="M2 15V2h17l-3 3H5v7zm44 18v13H29l3-3h11v-7z"/>
    <g transform="translate(8 8)">${symbol}</g>`;
}

const icons = new Map();
export function iconURL({ style, icon, key: feature }) {
  const key = style + "/" + feature + "/" + icon;
  if (!icons.has(key)) {
    const ink = inks[style];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" color="${ink}">
      <rect width="48" height="48" fill="#101321"/>
      <path fill="${ink}" opacity=".13" d="M0 38 48 5v26L0 48Z"/>
      ${itemSymbol(style, feature, icon, ink)}
    </svg>`;
    icons.set(key, "data:image/svg+xml," + encodeURIComponent(svg));
  }
  return icons.get(key);
}
