// Drawings and icons, picked by name from content.js. You should not need to open this file:
// the README lists every name. Drawings only use the classes a1..a5 (fills) and s1..s5 (lines),
// which styles.css colours from one hue, so each works in any colour, light or dark.

const many = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join("");
const BACK = '<circle class="a2" cx="50" cy="50" r="40"/>';

// Pictures of things, drawn in a 100x100 box and always shown whole.
const THINGS = {
  // Food and drink
  bread: '<path class="a3" d="M12 60c0-18 17-30 38-30s38 12 38 30c0 7-4 12-11 12H23c-7 0-11-5-11-12Z"/><path class="s1" d="m33 41 8 13m6-16 8 13m6-13 8 13"/><path class="s4" d="M20 80h60"/>',
  croissant: '<path class="a3" d="M10 66c0-26 18-44 40-44s40 18 40 44c-7-5-13-6-18-2-2-10-11-17-22-17s-20 7-22 17c-5-4-11-3-18 2Z"/><path class="s4" d="m36 27-5 21m19-25v19m14-15 5 21M19 42l10 13m52-13L71 55"/>',
  cup: '<path class="s3" style="stroke-width:6" d="M66 52h7a8 8 0 0 1 0 16h-9"/><path class="a4" d="M22 46h46v12a22 22 0 0 1-22 22h-2a22 22 0 0 1-22-22Z"/><path class="a3" d="M14 82h62v2a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4Z"/><path class="s5" d="M37 38c-5-6 5-9 0-16m15 16c-5-6 5-9 0-16"/>',
  cake: '<rect class="a4" x="48" y="20" width="4" height="18" rx="2"/><circle class="a5" cx="50" cy="16" r="4"/><rect class="a5" x="30" y="38" width="40" height="22" rx="4"/><rect class="a3" x="16" y="56" width="68" height="26" rx="4"/><path class="a1" d="M16 62q8.5 9 17 0t17 0 17 0 17 0v-2a4 4 0 0 0-4-4H20a4 4 0 0 0-4 4Z"/><path class="s4" d="M10 86h80"/>',
  wheat: '<path class="s4" d="M50 92V26"/><ellipse class="a3" cx="50" cy="18" rx="6" ry="10"/>' + many(4, (i) => `<ellipse class="a${i % 2 ? 5 : 3}" cx="40" cy="${34 + i * 13}" rx="6" ry="10" transform="rotate(-32 40 ${34 + i * 13})"/><ellipse class="a${i % 2 ? 3 : 5}" cx="60" cy="${34 + i * 13}" rx="6" ry="10" transform="rotate(32 60 ${34 + i * 13})"/>`),
  bowl: '<path class="s5" d="M40 34c-5-6 5-9 0-16m14 16c-5-6 5-9 0-16"/><path class="a4" d="M12 46h76a38 34 0 0 1-76 0Z"/><path class="a1" d="M22 46h56a28 6 0 0 1-56 0Z"/><rect class="a3" x="34" y="78" width="32" height="6" rx="3"/>',
  // Health and care
  tooth: '<path class="a1" d="M50 28c-7-6-24-7-26 8-1 10 3 15 5 26 1 8 3 16 8 16 6 0 4-16 13-16s7 16 13 16c5 0 7-8 8-16 2-11 6-16 5-26-2-15-19-14-26-8Z"/><path class="a5" d="m78 10 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z"/><path class="s3" d="M34 38c1-4 4-6 8-6"/>',
  heart: '<path class="a3" d="M50 84C27 67 14 54 14 39a18 18 0 0 1 36-7 18 18 0 0 1 36 7c0 15-13 28-36 45Z"/><path class="s1" d="M24 50h13l5-11 8 21 6-10h20"/>',
  cross: '<rect class="a3" x="18" y="18" width="64" height="64" rx="16"/><path class="a1" d="M43 30h14v13h13v14H57v13H43V57H30V43h13Z"/>',
  drop: '<path class="a3" d="M50 12c14 20 24 32 24 46a24 24 0 0 1-48 0c0-14 10-26 24-46Z"/><path class="s1" d="M38 60c0 7 5 12 12 12"/>',
  paw: '<ellipse class="a4" cx="50" cy="64" rx="18" ry="15"/><circle class="a4" cx="24" cy="46" r="8"/><circle class="a4" cx="40" cy="30" r="8"/><circle class="a4" cx="60" cy="30" r="8"/><circle class="a4" cx="76" cy="46" r="8"/>',
  dumbbell: '<rect class="a4" x="24" y="46" width="52" height="8" rx="2"/><rect class="a3" x="20" y="30" width="13" height="40" rx="5"/><rect class="a3" x="67" y="30" width="13" height="40" rx="5"/><rect class="a5" x="10" y="38" width="9" height="24" rx="4"/><rect class="a5" x="81" y="38" width="9" height="24" rx="4"/>',
  // Photography and occasions
  camera: '<path class="a4" d="m34 34 6-10h20l6 10Z"/><rect class="a4" x="12" y="32" width="76" height="50" rx="9"/><circle class="a1" cx="50" cy="57" r="18"/><circle class="a3" cx="50" cy="57" r="12"/><circle class="a1" cx="45" cy="52" r="3.5"/><rect class="a5" x="70" y="39" width="11" height="6" rx="3"/>',
  frame: '<rect class="a4" x="14" y="12" width="72" height="76" rx="3"/><rect class="a1" x="20" y="18" width="60" height="64"/><rect class="a2" x="27" y="25" width="46" height="50"/><circle class="a5" cx="59" cy="41" r="8"/><path class="a3" d="m27 63 13-13 11 10 8-6 14 12v9H27Z"/>',
  portrait: '<ellipse class="a4" cx="50" cy="50" rx="33" ry="40"/><ellipse class="a1" cx="50" cy="50" rx="27" ry="34"/><circle class="a3" cx="50" cy="41" r="11"/><path class="a3" d="M32 72c2-11 9-16 18-16s16 5 18 16c-9 10-27 10-36 0Z"/>',
  rings: '<path class="a5" d="m72 8 3 9 9 3-9 3-3 9-3-9-9-3 9-3Z"/><circle class="s3" style="stroke-width:6" cx="38" cy="58" r="21"/><circle class="s5" style="stroke-width:6" cx="62" cy="58" r="21"/>',
  flower: '<path class="s4" d="M50 94V50"/><path class="a3" d="M50 84c-15 0-22-9-24-20 13 0 22 7 24 20Zm0 0c15 0 22-9 24-20-13 0-22 7-24 20Z"/>' + many(6, (i) => `<circle class="a5" cx="50" cy="20" r="10" transform="rotate(${i * 60} 50 34)"/>`) + '<circle class="a4" cx="50" cy="34" r="8"/>',
  glass: '<path class="a1" d="M30 14h40c0 22-8 34-20 34S30 36 30 14Z"/><path class="a5" d="M32 28h36c-2 13-9 20-18 20s-16-7-18-20Z"/><path class="s4" d="M50 48v36M36 86h28"/>',
  // Trades and services
  wrench: '<g transform="rotate(40 50 50)"><path class="a4" d="M44 9.2V22a6 6 0 0 0 12 0V9.2a16 16 0 0 1 0 29.6V84a6 6 0 0 1-12 0V38.8a16 16 0 0 1 0-29.6Z"/><circle class="a1" cx="50" cy="82" r="2.5"/></g>',
  house: '<rect class="a4" x="62" y="24" width="8" height="18"/><path class="a4" d="M12 52 50 18l38 34Z"/><rect class="a3" x="22" y="50" width="56" height="36"/><rect class="a4" x="43" y="62" width="14" height="24" rx="2"/><rect class="a1" x="28" y="58" width="10" height="10"/><rect class="a1" x="62" y="58" width="10" height="10"/>',
  bike: '<circle class="s4" style="stroke-width:4" cx="26" cy="64" r="18"/><circle class="s4" style="stroke-width:4" cx="74" cy="64" r="18"/><path class="s3" style="stroke-width:4" d="m26 64 14-28h24l10 28M40 36l14 28H26m28 0 10-28"/><path class="s4" style="stroke-width:4" d="m64 36-3-10h9M35 30h11m-5 0v6"/><circle class="a5" cx="54" cy="64" r="4"/>',
  gear: many(8, (i) => `<rect class="a4" x="43" y="14" width="14" height="16" rx="3" transform="rotate(${i * 45} 50 50)"/>`) + '<circle class="a4" cx="50" cy="50" r="27"/><circle class="a1" cx="50" cy="50" r="11"/>',
  scissors: '<path class="a4" d="M41 62 67 12l5 4-23 52Zm18 0L33 12l-5 4 23 52Z"/><circle class="s3" style="stroke-width:6" cx="34" cy="76" r="10"/><circle class="s3" style="stroke-width:6" cx="66" cy="76" r="10"/><circle class="a5" cx="50" cy="46" r="3"/>',
  key: '<circle class="s4" style="stroke-width:7" cx="32" cy="38" r="15"/><path class="s4" style="stroke-width:7" d="m43 49 34 34m-10-10 9-9M57 63l8-8"/>',
  truck: '<rect class="a3" x="8" y="30" width="50" height="38" rx="4"/><path class="a4" d="M58 42h18l14 14v12H58Z"/><path class="a1" d="M64 47h10l8 9H64Z"/><circle class="a4" cx="28" cy="72" r="9"/><circle class="a4" cx="72" cy="72" r="9"/><circle class="a1" cx="28" cy="72" r="3"/><circle class="a1" cx="72" cy="72" r="3"/>',
  // Studio, work and learning
  pencil: '<g transform="rotate(38 50 50)"><rect class="a3" x="42" y="8" width="16" height="12" rx="4"/><rect class="a4" x="42" y="18" width="16" height="6"/><rect class="a5" x="42" y="24" width="16" height="46"/><path class="a1" d="M42 70h16l-8 20Z"/><path class="a4" d="M46.8 82h6.4L50 90Z"/></g>',
  screen: '<rect class="a4" x="10" y="18" width="80" height="54" rx="6"/><rect class="a1" x="16" y="24" width="68" height="42" rx="2"/><rect class="a3" x="22" y="31" width="26" height="6" rx="3"/><rect class="a2" x="22" y="43" width="42" height="4" rx="2"/><rect class="a2" x="22" y="52" width="30" height="4" rx="2"/><circle class="a5" cx="72" cy="52" r="7"/><path class="a4" d="M43 72h14l3 12H40Z"/><rect class="a4" x="30" y="83" width="40" height="5" rx="2.5"/>',
  book: '<rect class="a4" x="8" y="26" width="84" height="58" rx="4"/><path class="a1" d="M50 30c-9-7-22-9-36-7v50c14-2 27 0 36 7 9-7 22-9 36-7V23c-14-2-27 0-36 7Z"/><path class="s4" d="M50 30v50"/><path class="s2" d="M22 36c8 0 15 1 21 4M22 48c8 0 15 1 21 4M22 60c8 0 15 1 21 4"/><path class="a5" d="M64 20h12v30l-6-6-6 6Z"/>',
  bulb: '<path class="s3" d="M50 4v6M18 16l5 5m59-5-5 5M8 44h7m70 0h7"/><path class="a5" d="M50 16a26 26 0 0 0-16 46c4 3 5 6 5 10h22c0-4 1-7 5-10a26 26 0 0 0-16-46Z"/><path class="s1" d="m42 56 8-13 8 13"/><rect class="a4" x="39" y="72" width="22" height="12" rx="3"/><rect class="a4" x="44" y="86" width="12" height="5" rx="2.5"/>',
  note: '<path class="s4" style="stroke-width:6" d="M40 72V24l36-8v48"/><ellipse class="a4" cx="31" cy="72" rx="11" ry="9"/><ellipse class="a4" cx="67" cy="64" rx="11" ry="9"/><path class="a5" d="M40 24v12l36-8V16Z"/>',
  star: '<path class="a5" d="m50 10 10 30 30 10-30 10-10 30-10-30-30-10 30-10Z"/><path class="a4" d="m80 10 3 9 9 3-9 3-3 9-3-9-9-3 9-3ZM20 66l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z"/>',
  // Outdoors
  leaf: '<path class="a3" d="M20 82C14 44 38 18 82 16c2 44-22 68-62 66Z"/><path class="s1" d="M22 80 66 34M40 62V44m10 8h18"/>',
  plant: '<ellipse class="a3" cx="50" cy="34" rx="9" ry="24"/><ellipse class="a5" cx="50" cy="38" rx="8" ry="22" transform="rotate(-42 50 58)"/><ellipse class="a3" cx="50" cy="38" rx="8" ry="22" transform="rotate(42 50 58)"/><path class="a4" d="M32 62h36l-5 26H37Z"/><rect class="a4" x="28" y="56" width="44" height="9" rx="3"/>',
  mountain: '<circle class="a5" cx="70" cy="28" r="11"/><path class="a4" d="m6 84 30-50 15 24 11-15 32 41Z"/><path class="a1" d="m36 34-9 15 8-4 5 5 4-5Z"/>',
  wave: '<circle class="a5" cx="70" cy="30" r="12"/><path class="a3" d="M4 62q11.5-12 23 0t23 0 23 0 23 0v26H4Z"/><path class="a4" d="M4 76q11.5-10 23 0t23 0 23 0 23 0v12H4Z"/>',
};

// Patterns, drawn in a 100x125 box and cropped to fill any shape.
const PATTERNS = {
  dawn: () => '<circle class="a5" cx="66" cy="46" r="19"/><path class="a2" d="M0 78c18-16 34-16 52-4s32 10 48-6v57H0Z"/><path class="a3" d="M0 96c20-14 38-10 56 0s30 8 44-2v31H0Z"/><path class="a4" d="M0 113c22-10 44-6 62 2s26 4 38-2v12H0Z"/>',
  ripples: () => [118, 96, 74, 52, 30, 12].map((r, i) => `<circle class="a${[2, 3, 5, 2, 4, 1][i]}" cx="16" cy="109" r="${r}"/>`).join(""),
  tiles: () => many(20, (n) => {
    const x = n % 4, y = Math.floor(n / 4), turn = (x * 3 + y * 5 + x * y) % 4;
    const dx = turn % 2 ? -25 : 25, dy = turn > 1 ? -25 : 25;
    return `<path class="a${[3, 5, 2, 4][(x + y * 3) % 4]}" d="M${x * 25 + (dx < 0 ? 25 : 0)} ${y * 25 + (dy < 0 ? 25 : 0)}h${dx}a25 25 0 0 ${dx * dy > 0 ? 1 : 0} ${-dx} ${dy}Z"/>`;
  }),
  waves: () => many(5, (i) => `<path class="a${[2, 5, 3, 2, 4][i]}" d="M0 ${30 + i * 21}q12.5-${11 - i} 25 0t25 0 25 0 25 0V125H0Z"/>`),
  bloom: () => '<rect class="a2" width="100" height="125"/>' + many(8, (i) => `<ellipse class="a${i % 2 ? 1 : 5}" cx="50" cy="35" rx="11" ry="25" transform="rotate(${i * 45} 50 62.5)"/>`) + '<circle class="a4" cx="50" cy="62.5" r="10"/>',
  arch: () => many(4, (i) => {
    const w = 84 - i * 21, x = (100 - w) / 2;
    return `<path class="a${[2, 3, 5, 4][i]}" d="M${x} 125V${24 + i * 17 + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V125Z"/>`;
  }),
  dots: () => many(20, (n) => `<circle class="a${[3, 2, 5, 4, 2][(n * 3) % 5]}" cx="${12.5 + (n % 4) * 25}" cy="${12.5 + Math.floor(n / 4) * 25}" r="${[9, 6, 11, 7][(n * 7) % 4]}"/>`),
  stripes: () => many(7, (i) => `<path class="a${[3, 2, 5, 2, 4, 2, 3][i]}" d="M${-60 + i * 26} 125 ${5 + i * 26} 0h14L${-46 + i * 26} 125Z"/>`),
};
const PATTERN_NAMES = Object.keys(PATTERNS);

// drawing("bread") returns ready SVG markup. An unknown or missing name gets a pattern, picked by `index`.
export function drawing(name, index = 0) {
  if (THINGS[name]) return `<svg viewBox="0 0 100 100" aria-hidden="true">${BACK}${THINGS[name]}</svg>`;
  if (ICONS[name]) return `<svg viewBox="0 0 100 100" aria-hidden="true">${BACK}<path class="s4" style="stroke-width:1.7" transform="translate(17 17) scale(2.75)" d="${ICONS[name]}"/></svg>`;
  const pattern = PATTERNS[name] || PATTERNS[PATTERN_NAMES[index % PATTERN_NAMES.length]];
  return `<svg viewBox="0 0 100 125" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${pattern()}</svg>`;
}

// Small line icons (24x24). Any icon name also works as a drawing.
const ICONS = {
  arrow: "M5 12h14m-5-5 5 5-5 5",
  bag: "M5 8h14l-1 12H6L5 8Zm4 0V6a3 3 0 0 1 6 0v2",
  bolt: "M13 3 5 14h6l-1 7 8-11h-6l1-7Z",
  brush: "M14 4l6 6-8 8H6v-6l8-8Zm-8 14-3 3",
  cake: "M4 20h16v-7H4v7Zm0-3c3 2 5-2 8 0s5-2 8 0M12 6v4m0-7v1",
  calendar: "M4 6h16v14H4V6Zm0 5h16M8 3v4m8-4v4",
  camera: "M3 8h4l2-3h6l2 3h4v11H3V8Zm9 8a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z",
  chat: "M4 5h16v11H10l-5 4v-4H4V5Z",
  check: "m5 12.5 4.5 4.5L19 7.5",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-14v5l3 2",
  cup: "M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9Zm13 1h2a2 2 0 0 1 0 5h-2M8 3v3m4-3v3",
  heart: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z",
  home: "m3 11 9-8 9 8M5 10v10h14V10m-9 10v-6h4v6",
  leaf: "M5 19C5 9 10 5 20 4c0 10-4 15-14 15Zm0 0 8-8",
  mail: "M3 6h18v12H3V6Zm0 1 9 7 9-7",
  phone: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1Z",
  pin: "M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11Zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
  scissors: "M6 20a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Zm12 0a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM8 16 17 3M16 16 7 3",
  shield: "M12 3 5 6v6c0 4 3 7 7 9 4-2 7-5 7-9V6l-7-3Zm-3 9 2 2 4-4",
  smile: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-4-7a4.5 4.5 0 0 0 8 0M9 9.5v.5m6-.5v.5",
  sparkle: "M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6Zm7 13 .5 2 2 .5-2 .5-.5 2-.5-2-2-.5 2-.5.5-2Z",
  star: "m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.8l-5.4 3 1.1-6.1L3.2 9.4l6.1-.8L12 3Z",
  tooth: "M12 6c-2-2-6-2-6 2 0 3 1 4 1.5 7 .3 2 .8 4 2 4 1.5 0 1-4 2.5-4s1 4 2.5 4c1.2 0 1.7-2 2-4 .5-3 1.5-4 1.5-7 0-4-4-4-6-2Z",
  truck: "M2 6h11v10H2V6Zm11 4h4l4 4v2h-8v-6ZM6.5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm10 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  users: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6 9c0-3.5 2.5-6 6-6s6 2.5 6 6m1-9a3 3 0 1 0-1-5.8M17 14c2.5.5 4 2.5 4 6",
  wheat: "M12 21V8m0 0c0-3 2-5 4-5 0 3-1 5-4 5Zm0 0C12 5 10 3 8 3c0 3 1 5 4 5Zm0 6c0-3 2-5 4-5 0 3-1 5-4 5Zm0 0c0-3-2-5-4-5 0 3 1 5 4 5Z",
  wrench: "M14.5 6.5a4 4 0 0 0-5.3 5.3L4 17l3 3 5.2-5.2a4 4 0 0 0 5.3-5.3L15 12l-3-3 2.5-2.5Z",
};

// icon("clock") returns SVG markup, or "" when there is no icon with that name.
export const icon = (name) => (ICONS[name] ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>` : "");
