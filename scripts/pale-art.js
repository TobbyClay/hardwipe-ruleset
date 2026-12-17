// PALE's ten recovered frames. Fragments are static, like the maker plates.
// No SVG IDs or animation clocks: the same image can appear twice in a popped-out chat.
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join("");
const eye = `<path d="M8 40Q42 2 91 35Q56 74 8 40Z" fill="currentColor"/>
  <path d="M4 35Q41-3 94 31M2 42Q34 72 84 52M19 58Q43 70 68 61M27 14Q43 6 61 11" opacity=".68"/>
  <g transform="translate(50 37)">
    <circle r="16" fill="#020907" stroke="#020907"/>
    ${repeat(35, i => `<path d="M0 -16v${3 + i * 7 % 8}" transform="rotate(${i * 10.286})" opacity=".68"/>`)}
    <circle r="7" fill="#010605"/><circle cx="-6" cy="-6" r="2.8" fill="white"/>
  </g>
  <path d="M10 38l11-3 5 3 6-1m-9 0-2 6m59-13-6 6-4-2-4 3m7-1 1 6" stroke="#16332a"/>
  <path d="M22 25l-5-8m11 5-5-11m14 7-3-8m11 6 1-10m12 10 3-8m9 11 6-9m1 14 7-9M35 58v9l-8 8m43-23v12l4 4"/>
  <path d="M56 47H97M79 49h12M0 29h43" stroke="#010706" stroke-width="2"/>`;

const hand = `<path d="M45 82L43 68 27 55 10 45C2 37 8 35 15 38L31 45 19 17Q18 9 24 13L40 37 35 9Q36 3 40 7L51 36 53 4Q57-2 59 5L62 36 72 14Q77 9 78 16L71 41Q77 55 64 68L66 82" fill="currentColor" fill-opacity=".17"/>
  <path d="M48 82L48 65 35 52 13 41M54 80V64L43 53V45L23 16M56 55L49 48 39 10M58 77V58L63 53V45L74 18M55 44L57 6M64 80L60 68L72 53"/>
  <path d="M50 43h12v11H50z" fill="#010807"/><circle cx="56" cy="48" r="3" fill="currentColor"/>
  <path d="M19 16l6-3m11-3 6-1m11-3h6m13 9 6 2M36 36L30 34 19 8M67 32V20l5-15" stroke-width="2"/>
  <path d="M33 27h32M30 47h41M36 61h36M46 72h25" stroke="#04120e" stroke-width="2"/>`;

const mask = `<path d="M-10-5Q-11-16 0-16Q12-16 10-5L7 9 2 16H-3L-8 9Z" fill="currentColor"/>
  <path d="M-9-6L-2-5 -3-1 -8 0ZM9-7L2-5 3-1 8-2ZM-2 5Q0-2 2 5L3 12H-3Z" fill="#040708" stroke="none"/>
  <path d="M-4 -12L4-12M-7-10H1M5 1L4 8M-7 0L-5 7" stroke="#040708" opacity=".5"/>`;

// [mark, source, finding, drawing in the 100 × 80 exposure]
const frames = {
  pale: ["Unsigned", "CAM 06", "Lens cap still on", eye],
  "pl-dormant": ["Dormant", "ICU 04", "Off life support since May",
    `<path d="M2 27Q48 61 97 25Q51 48 2 27Z" fill="currentColor"/>
     <path d="M6 20Q48 2 88 20M16 23Q40 10 76 24M32 48Q47 54 76 42" opacity=".5"/>
     ${repeat(13, i => `<path d="M${13 + i * 6} ${43 - (i - 6) ** 2 * .3}l${i - 6} ${6 + i * 7 % 10}"/>`)}
     <path d="M0 65H45l5-3 3 3h8l3-16 3 26 4-10h6l4-4 4 4H100" class="hwp-trace" stroke-width="1.7"/>`],
  "pl-relic": ["Relic", "EXHUMED", "Pulse 62 bpm",
    `<g transform="rotate(-9 50 40)">
     <circle cx="49" cy="33" r="31" stroke-dasharray="2 3"/>
     <circle cx="49" cy="33" r="27" opacity=".45"/>
     <path d="M32 83L35 58C35 46 24 43 25 30Q25 9 46 8Q69 7 71 28L68 33 77 42 70 44 68 49 69 55Q69 61 54 60L56 81" fill="#090d0e" stroke-width="2"/>
     <path d="M32 16Q43 5 61 15L68 27 51 31 44 44 27 35Z" fill="currentColor" opacity=".55"/>
     <path d="M66 31L54 35 59 39 65 37Z" fill="currentColor"/>
     <path d="M65 46H55L48 53V81M61 50H56L52 54V71M33 23H40L45 28H53M28 29H34L41 36V59L24 75M43 32V51L32 62"/>
     <path d="M37 36H17L8 45M48 21H40L30 11H14M55 48H83L95 36" stroke-dasharray="4 2" class="hwp-trace"/>
     </g>`],
  "pl-overrun": ["Overrun", "PRINTS", "Inside the glass",
    `<g transform="translate(-7 47) rotate(-24) scale(.67)" opacity=".46">${hand}</g>
     <g transform="translate(112 39) rotate(161) scale(.65)" opacity=".54">${hand}</g>
     <g transform="translate(3 3) rotate(8 50 40)">${hand}</g>`],
  "pl-quar": ["Sealed", "SEAL INTACT", "12 beds · 13 patients",
    `<path d="M16 79V9L22 3H78L84 9V79M22 79V11L25 9H75L78 11V79" opacity=".7"/>
     <path d="M41 10H56V78H41Z" fill="currentColor" fill-opacity=".18"/>
     <g transform="translate(49 33) rotate(-12) scale(.93)">${mask}</g>
     <path d="M30 10V79M68 10V79M49 47V80" opacity=".6"/>
     <g transform="rotate(-15 50 54)">
       <path d="M4 47H96V61H4Z" fill="currentColor"/>
       ${repeat(9, i => `<path d="M${7 + 10 * i} 59l6-10" stroke="#0c0e10" stroke-width="5"/>`)}
     </g>`],
  "pl-chorus": ["Chorus", "ONE MIC", "Six voices on tape",
    [[14, 24, .72, -16], [83, 24, .76, 10], [57, 18, .84, 13], [33, 46, 1.1, -8], [74, 53, 1.25, 12], [48, 50, 1.6, 3]]
      .map(([x, y, s, angle], i) => `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${s})" opacity="${.35 + i * .13}">${mask}</g>`).join("") +
    `<path d="M3 28H76M28 55H98M11 58H65" stroke="#0b1513" stroke-width="2"/>`],
  "pl-hollow": ["Hollowed", "ARASAKA", "Deceased · Access granted",
    `<circle cx="50" cy="35" r="33" fill="#ac2135" stroke="none"/>
     <path d="M50 80V24M50 50L27 28M50 50L73 28" stroke="#08090b" stroke-width="6"/>
     <g fill="#09090c" stroke="none"><circle cx="26" cy="26" r="8"/><circle cx="50" cy="15" r="8"/><circle cx="74" cy="26" r="8"/></g>
     <path d="M28 64L16 75M69 49V62L76 69V80M41 47L34 54V71L29 77" opacity=".7"/>
     <g transform="translate(12 18) scale(.76)">${eye}</g>`],
  "pl-tty": ["Intercept", "03:17", "“Dad, it’s cold in here.”",
    `<path d="M6 21V8H19M80 8H94V21M6 59V72H19M80 72H94V59" opacity=".7"/>
     <path d="M8 40H92M8 26H92M8 54H92" stroke-dasharray="1 3" opacity=".6"/>
     <g transform="translate(51 39) scale(1.8)" opacity=".44">${mask}</g>
     ${[2, 5, 1, 3, 8, 4, 19, 9, 4, 13, 21, 14, 7, 14, 8, 18, 33, 23, 7, 26, 18, 9, 5, 12, 7, 3, 4, 1, 2].map((h, i) =>
       `<path d="M${8 + i * 3} ${40 - h}v${h * 2}" stroke-width="1.6"/>`).join("")}`],
  "pl-crash": ["Stop screen", "RESTORING", "First copy still awake",
    `<g class="hwp-trace" transform="translate(31 40) scale(1.96 2)" opacity=".45">${mask}</g>
     <g transform="translate(57 40) scale(2.12 2.27)">${mask}</g>
     <path d="M12 24H66M37 38H87M12 55H69M40 60H88" stroke="#030609" stroke-width="3"/>
     <path d="M0 25H38M57 39H92M20 56H50M69 60H94" stroke-width="2"/>
     <path d="M13 10H27M2 43H14M89 56H96M14 61H23M27 70H41" class="hwp-trace" stroke-width="5"/>`],
  "pl-tag": ["Found", "BAG 17", "“I buried this with her.”",
    `<g transform="rotate(8 50 39)">
       <rect x="18" y="4" width="65" height="73" fill="#d7cfb9" stroke="#e4dac1"/>
       <rect x="22" y="8" width="57" height="55" fill="#0b1315" stroke="none"/>
       <path d="M25 12H71V62H25Z" stroke="#45635d" stroke-dasharray="2 3"/>
       <g transform="translate(52 32) scale(1.12)" opacity=".79">${mask}</g>
       <path d="M28 61L29 53 44 46 49 55 57 46 73 53 77 61" fill="#425451"/>
       <path d="M38 26L66 29" stroke="#050708" stroke-width="6"/>
       <path d="M36 26L66 29M46 25L42 32" class="hwp-trace"/>
       <path d="M33 67l12 4 9-4 8 3 10-2" stroke="#602326"/>
     </g>`]
};

export function paleArt(key) {
  const [label, source, finding, lines] = frames[key] ?? frames.pale;
  return {
    mark: `PALE<small>${label}</small>`,
    emblems: `<svg class="hwp-exposure" aria-hidden="true" focusable="false" viewBox="0 0 100 80" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round">${lines}</svg>`,
    plate: `<span>${source}</span><b>${finding}</b>`
  };
}
