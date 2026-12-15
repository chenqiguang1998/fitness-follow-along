// 正面示意肌群图：亮 = 主要发力，半亮 = 协同，斜纹 = 身体背面
const BodyMap = (() => {
  const BODY = `
    <circle cx="70" cy="32" r="16"/>
    <rect x="64" y="45" width="12" height="12" rx="5"/>
    <path d="M38 58 L102 58 L97 124 L43 124 Z"/>
    <path d="M43 124 L97 124 L93 150 L47 150 Z"/>
    <line x1="40" y1="61" x2="28" y2="106" stroke-width="15"/>
    <line x1="28" y1="106" x2="20" y2="150" stroke-width="12"/>
    <line x1="100" y1="61" x2="112" y2="106" stroke-width="15"/>
    <line x1="112" y1="106" x2="120" y2="150" stroke-width="12"/>
    <line x1="57" y1="150" x2="54" y2="214" stroke-width="21"/>
    <line x1="54" y1="214" x2="52" y2="268" stroke-width="16"/>
    <line x1="83" y1="150" x2="86" y2="214" stroke-width="21"/>
    <line x1="86" y1="214" x2="88" y2="268" stroke-width="16"/>
    <ellipse cx="48" cy="274" rx="13" ry="6"/>
    <ellipse cx="92" cy="274" rx="13" ry="6"/>`;

  const E = (cx, cy, rx, ry) => ({ e: [cx, cy, rx, ry] });
  const REGIONS = {
    deltoids:   [E(41, 62, 10, 9), E(99, 62, 10, 9)],
    chest:      [E(61, 74, 12, 10), E(79, 74, 12, 10)],
    traps:      [E(70, 52, 20, 6)],
    rhomboids:  [E(70, 68, 15, 9)],
    abdominals: [{ p: 'M60 88 h20 a6 6 0 0 1 6 6 v24 a6 6 0 0 1 -6 6 h-20 a6 6 0 0 1 -6 -6 v-24 a6 6 0 0 1 6 -6 Z' }],
    obliques:   [E(51, 104, 6, 15), E(89, 104, 6, 15)],
    lowerback:  [E(70, 118, 13, 9)],
    hipflexors: [E(58, 133, 8, 8), E(82, 133, 8, 8)],
    glutes:     [E(56, 143, 12, 9), E(84, 143, 12, 9)],
    abductors:  [E(52, 151, 7, 8), E(88, 151, 7, 8)],
    quadriceps: [E(57, 180, 10, 27), E(83, 180, 10, 27)],
    hamstrings: [E(57, 186, 9, 24), E(83, 186, 9, 24)],
    calves:     [E(54, 238, 8, 17), E(86, 238, 8, 17)],
    triceps:    [E(31, 84, 7, 18), E(109, 84, 7, 18)]
  };
  const BACK = new Set(['traps', 'rhomboids', 'lowerback', 'hamstrings', 'triceps', 'glutes']);

  function setup(svg) {
    const hatch = 'hatch-' + (svg.id || 'x');
    let out = `<defs><pattern id="${hatch}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="6" stroke="#7cf7c4" stroke-width="3" opacity=".9"/></pattern></defs>
      <g class="bm-body">${BODY}</g>`;
    for (const id in REGIONS) {
      const shapes = REGIONS[id].map(s => s.e
        ? `<ellipse cx="${s.e[0]}" cy="${s.e[1]}" rx="${s.e[2]}" ry="${s.e[3]}"/>`
        : `<path d="${s.p}"/>`).join('');
      out += `<g class="bm-m${BACK.has(id) ? ' back' : ''}" data-m="${id}"${
        BACK.has(id) ? ` fill="url(#${hatch})" color="currentColor"` : ''}>${shapes}</g>`;
    }
    svg.innerHTML = out;
  }

  function highlight(svg, primary = [], secondary = []) {
    svg.querySelectorAll('.bm-m').forEach(g => {
      const id = g.dataset.m;
      g.classList.toggle('on', primary.includes(id));
      g.classList.toggle('sub', secondary.includes(id));
    });
  }

  return { setup, highlight, REGIONS };
})();
