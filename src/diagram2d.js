// Labeled 2D diagram, used when WebGL isn't available (or with ?view=2d).
// Same interface as the 3D scene, so the tour and challenge work the same way.
import { PARTS, TOUR } from './content.js';

const NS = 'http://www.w3.org/2000/svg';
const num = id => TOUR.indexOf(id) + 1;

// Each part: SVG markup plus where its number marker sits.
function art() {
  const chloros = [[360, 90, 0], [445, 86, 8], [530, 90, -6], [615, 88, 4], [712, 150, 90], [714, 240, 86], [712, 330, 94], [640, 398, 6], [555, 402, -4], [470, 398, 3]];
  const mitos = [[292, 92, 20], [700, 398, -10], [100, 250, 80], [290, 318, -30], [240, 410, 8]];
  const ribos = [[110, 100], [140, 80], [270, 70], [300, 130], [90, 160], [95, 300], [130, 280], [270, 250], [250, 290], [180, 300], [300, 400], [340, 420], [690, 75], [735, 100], [735, 380], [390, 410], [600, 420], [290, 180], [310, 220], [80, 380]];
  const chl = chloros.map(([x, y, r]) =>
    `<g transform="translate(${x} ${y}) rotate(${r})"><ellipse rx="30" ry="14" class="d2-chloro"/><g class="d2-granum"><rect x="-17" y="-7" width="7" height="14" rx="2"/><rect x="-4" y="-7" width="7" height="14" rx="2"/><rect x="9" y="-7" width="7" height="14" rx="2"/></g></g>`).join('');
  const mit = mitos.map(([x, y, r]) =>
    `<g transform="translate(${x} ${y}) rotate(${r})"><ellipse rx="24" ry="11" class="d2-mito"/><path class="d2-cristae" d="M-16 0 l4 -7 l4 14 l4 -14 l4 14 l4 -14 l4 14 l4 -7"/></g>`).join('');
  const rib = ribos.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" class="d2-ribo"/>`).join('');
  const arc = (r, a0, a1) => {
    const p = a => [190 + r * Math.cos(a * Math.PI / 180), 170 + r * Math.sin(a * Math.PI / 180)];
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  };
  const rerDots = [];
  [[88, 15, 120], [102, 20, 115], [116, 28, 108]].forEach(([r, a0, a1]) => {
    for (let a = a0 + 4; a < a1; a += 9) {
      const o = (a % 18 ? -1 : 1) * 5;
      rerDots.push(`<circle cx="${(190 + (r + o) * Math.cos(a * Math.PI / 180)).toFixed(1)}" cy="${(170 + (r + o) * Math.sin(a * Math.PI / 180)).toFixed(1)}" r="2.6" class="d2-ribo"/>`);
    }
  });
  return {
    'cell-wall': { svg: `<rect x="40" y="40" width="720" height="400" rx="30" class="d2-wall"/><rect x="40" y="40" width="720" height="400" rx="30" class="d2-hit-stroke" stroke-width="22"/>`, at: [44, 44] },
    'cell-membrane': { svg: `<rect x="59.5" y="59.5" width="681" height="361" rx="16" class="d2-membrane"/><rect x="59.5" y="59.5" width="681" height="361" rx="16" class="d2-hit-stroke" stroke-width="14"/>`, at: [56, 470 - 46] },
    'cytoplasm': { svg: `<rect x="56" y="56" width="688" height="368" rx="18" class="d2-cyto"/>`, at: [420, 440 - 60] },
    'vacuole': { svg: `<ellipse cx="480" cy="245" rx="200" ry="128" class="d2-vacuole"/>`, at: [480, 245] },
    'nucleus': { svg: `<circle cx="190" cy="170" r="72" class="d2-nucleus"/><circle cx="190" cy="170" r="64" class="d2-nucleus-inner"/>`, at: [150, 120] },
    'nucleolus': { svg: `<circle cx="200" cy="180" r="24" class="d2-nucleolus"/>`, at: [200, 180] },
    'rough-er': { svg: `<path d="${arc(88, 15, 120)} ${arc(102, 20, 115)} ${arc(116, 28, 108)}" class="d2-rer"/>${rerDots.join('')}`, at: [262, 250] },
    'smooth-er': { svg: `<path d="M92 360 q18 -22 36 0 t36 0 t36 0 M100 392 q16 -18 32 0 t32 0 t32 0 t26 -8 M130 340 q-10 30 10 60" class="d2-ser"/>`, at: [150, 405] },
    'golgi': { svg: `<g class="d2-golgi"><path d="M262 342 q34 22 68 0"/><path d="M258 356 q38 24 76 0"/><path d="M256 370 q42 26 84 0"/><path d="M262 384 q36 22 72 0"/><circle cx="348" cy="352" r="5"/><circle cx="352" cy="370" r="4"/><circle cx="246" cy="362" r="4.5"/></g>`, at: [300, 372] },
    'ribosomes': { svg: rib, at: [300, 130] },
    'chloroplasts': { svg: chl, at: [530, 90] },
    'mitochondria': { svg: mit, at: [262, 300] }
  };
}

// The diagram's SVG markup. Also used by the printable worksheet.
// opts.title / opts.desc override the accessible name; opts.idPrefix keeps ids unique.
export function diagramMarkup({ title = 'Labeled diagram of a plant cell', desc, idPrefix = 'd2', numbers = null } = {}) {
  const n = id => (numbers ? numbers[id] : num(id));
  const a = art();
  const order = ['cell-wall', 'cytoplasm', 'cell-membrane', 'vacuole', 'nucleus', 'nucleolus', 'rough-er', 'smooth-er', 'golgi', 'chloroplasts', 'mitochondria', 'ribosomes'];
  const groups = order.map(id => `<g class="d2-part" data-part="${id}">${a[id].svg}</g>`).join('');
  const markers = order.map(id => {
    const [x, y] = a[id].at;
    return `<g class="d2-marker" data-for="${id}" transform="translate(${x} ${y})" aria-hidden="true"><circle r="15"/><text y="5.5" text-anchor="middle">${n(id)}</text></g>`;
  }).join('');
  const d = desc || `A cross-section of a box-shaped plant cell. Numbers on the diagram match the numbered parts list: ${PARTS.map(p => num(p.id) + ' ' + p.name).sort((x, y) => parseInt(x) - parseInt(y)).join(', ')}.`;
  return `<svg viewBox="8 8 784 464" role="img" aria-labelledby="${idPrefix}-title ${idPrefix}-desc" class="diagram__svg">
    <title id="${idPrefix}-title">${title}</title>
    <desc id="${idPrefix}-desc">${d}</desc>
    ${groups}<g class="d2-markers">${markers}</g></svg>`;
}

export function createDiagram2D(container) {
  const wrap = document.createElement('div');
  wrap.className = 'diagram';
  const a = art();
  wrap.innerHTML = diagramMarkup();
  container.prepend(wrap);
  const svg = wrap.querySelector('svg');

  const handlers = { hover: () => {}, pick: () => {} };
  const rel = e => { const r = container.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const partOf = e => { const g = e.target.closest('.d2-part'); return g && !g.classList.contains('is-faded') ? g.dataset.part : null; };
  svg.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') handlers.hover(partOf(e), rel(e)); });
  svg.addEventListener('pointerleave', () => handlers.hover(null));
  svg.addEventListener('click', e => handlers.pick(partOf(e), rel(e)));

  const set = (cls, id) => svg.querySelectorAll('.d2-part').forEach(g => g.classList.toggle(cls, g.dataset.part === id));
  return {
    kind: '2d',
    onHover(cb) { handlers.hover = cb; },
    onPick(cb) { handlers.pick = cb; },
    onFrame() {},
    setHover(id) { set('is-hover', id); },
    setSelected(id) { set('is-selected', id); },
    flyTo() {},
    setAnimal(on) {
      ['cell-wall', 'chloroplasts', 'vacuole'].forEach(id => {
        svg.querySelector(`[data-part="${id}"]`).classList.toggle('is-faded', on);
        svg.querySelector(`[data-for="${id}"]`).classList.toggle('is-faded', on);
      });
      svg.classList.toggle('is-animal', on);
    },
    setMotion() {}, setLowPower() {}, orbit() {}, zoom() {},
    get motion() { return false; },
    setMarkers(on) { svg.classList.toggle('hide-markers', !on); },
    screenPos(id) {
      const at = a[id] && a[id].at;
      const ctm = svg.getScreenCTM();
      if (!at || !ctm) return null;
      const pt = new DOMPoint(at[0], at[1]).matrixTransform(ctm);
      const c = container.getBoundingClientRect();
      return { x: pt.x - c.left, y: pt.y - c.top };
    },
    setCargo() {},
    get reduced() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; },
    stats() { return null; },
    destroy() { wrap.remove(); }
  };
}
