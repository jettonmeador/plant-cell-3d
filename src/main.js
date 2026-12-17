// App wiring: parts list, info card, the two tours, find-it challenge, toggles.
// The 3D model lives in a separate bundle (dist/scene3d.js) that loads only
// when the device can show WebGL. Everything else works with the 2D diagram.
import { PARTS, BY_ID, TOUR, CHALLENGE, PROTEIN_TOUR, ANIMAL_SHAPE, ANIMAL_EXTRA, PROTEIN_KEY, LISTEN, RESULTS, shortName } from './content.js';
import { createDiagram2D } from './diagram2d.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const viewEl = $('#view');
const labelEl = $('#label');
const markersEl = $('#markers');
const announceEl = $('#announce');
const params = new URLSearchParams(location.search);
const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } } };
const narrowMQ = window.matchMedia('(max-width: 860px)');

let view = null;
let mode = 'explore';
let selected = null;
let animal = false;
const state = { tour: 0, tourKind: 'parts', protein: 0, ch: null };

// ---------- Announcements for screen readers ----------
let announceTimer;
function announce(text) {
  announceEl.textContent = '';
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => { announceEl.textContent = text; }, 60);
}

// ---------- View: the 3D model, or the 2D diagram as a fallback ----------
function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.onload = resolve; s.onerror = reject;
    document.head.appendChild(s);
  });
}
async function startView() {
  const want2d = params.get('view') === '2d';
  if (!want2d && webglAvailable()) {
    try {
      await loadScript('dist/scene3d.js');
      view = window.PlantCell3D.createScene3D(viewEl, { onFail: () => use2D('lost') });
    } catch (e) { console.warn(e); view = null; }
  }
  if (!view) use2D(want2d ? 'asked' : 'none');
  else wireView();
}
function use2D(reason) {
  if (view && view.kind === '2d') return;
  if (view) { try { view.destroy(); } catch (e) { /* context already gone */ } }
  view = createDiagram2D(viewEl);
  document.body.classList.add('is-2d');
  viewEl.setAttribute('aria-roledescription', 'diagram');
  viewEl.removeAttribute('role');
  viewEl.removeAttribute('tabindex');
  $('#view-help').textContent = {
    asked: 'This is the flat diagram. The numbers match the parts list.',
    none: 'Your device can’t show the 3D model, so here’s a flat diagram instead. The numbers match the parts list.',
    lost: 'The 3D model stopped working on this device, so here’s a flat diagram instead. The numbers match the parts list.'
  }[reason];
  const sw = $('#view-switch');
  if (reason === 'asked') { sw.textContent = 'Show the 3D model'; sw.href = location.pathname; } else sw.parentElement.hidden = true;
  wireView();
}
function wireView() {
  const loading = $('#loading'); if (loading) loading.remove();
  view.onHover(onHover);
  view.onPick(onPick);
  view.onFrame(() => { positionLabel(); positionMarkers(); });
  view.setAnimal(animal);
  if (selected) view.setSelected(selected);
  if (view.setMarkers) view.setMarkers(mode !== 'challenge');
  setupToggles();
  if (mode === 'tour') renderTour();
  if (mode === 'challenge') renderMarkers();
}
new ResizeObserver(() => { positionLabel(); positionMarkers(); }).observe(viewEl);

// ---------- Label chip ----------
let labelFor = null, labelAt = null;
function revealed(id) { return mode !== 'challenge' || (state.ch && (state.ch.solved || state.ch.revealed.has(id))); }
function showLabel(id, at) {
  if (!id || !revealed(id)) { labelEl.hidden = true; labelFor = null; return; }
  labelFor = id; labelAt = at || null;
  labelEl.textContent = shortName(BY_ID[id]);
  labelEl.hidden = false;
  positionLabel();
}
function positionLabel() {
  if (!labelFor || !view) return;
  const p = labelAt || view.screenPos(labelFor);
  if (!p) { labelEl.hidden = true; return; }
  const w = viewEl.clientWidth;
  const lw = labelEl.offsetWidth;
  const x = Math.max(8, Math.min(w - lw - 8, p.x - lw / 2));
  const y = Math.max(8, p.y - labelEl.offsetHeight - 14);
  labelEl.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  labelEl.hidden = false;
}

// ---------- Numbered markers on the model (find-it challenge) ----------
function renderMarkers() {
  const c = state.ch;
  if (mode !== 'challenge' || !c) { markersEl.innerHTML = ''; markersEl.hidden = true; return; }
  markersEl.hidden = false;
  markersEl.innerHTML = Object.entries(c.nums).map(([id, n]) =>
    `<span class="marker${c.revealed.has(id) ? ' is-revealed' : ''}" data-part="${id}">${n}</span>`).join('');
  positionMarkers();
}
function positionMarkers() {
  if (markersEl.hidden || !view) return;
  const items = [...markersEl.children].map(el => ({ el, p: view.screenPos(el.dataset.part) }));
  // Nudge overlapping markers apart so every number stays readable.
  const pts = items.filter(i => i.p).map(i => ({ ...i, x: i.p.x, y: i.p.y }));
  for (let k = 0; k < 8; k++) {
    for (let a = 0; a < pts.length; a++) for (let b = a + 1; b < pts.length; b++) {
      const dx = pts[b].x - pts[a].x, dy = pts[b].y - pts[a].y, d = Math.hypot(dx, dy) || 0.01;
      if (d < 30) { const push = (30 - d) / 2; pts[a].x -= dx / d * push; pts[a].y -= dy / d * push; pts[b].x += dx / d * push; pts[b].y += dy / d * push; }
    }
  }
  const w = viewEl.clientWidth, h = viewEl.clientHeight;
  items.forEach(i => { if (!i.p) i.el.hidden = true; });
  pts.forEach(i => {
    // A part that's off screen after zooming in gets no marker, rather than one pinned to the edge.
    const off = i.p.x < 4 || i.p.y < 4 || i.p.x > w - 4 || i.p.y > h - 4;
    i.el.hidden = off;
    if (!off) i.el.style.transform = `translate(${Math.round(Math.max(14, Math.min(w - 14, i.x)))}px, ${Math.round(Math.max(14, Math.min(h - 14, i.y)))}px)`;
  });
}

// ---------- Hover and pick from the model ----------
let hoverId = null;
function onHover(id, at) {
  if (id === hoverId && id) { if (labelFor === id) { labelAt = at; positionLabel(); } return; }
  hoverId = id;
  if (mode !== 'challenge') view.setHover(id);
  viewEl.style.cursor = id ? 'pointer' : '';
  if (id) showLabel(id, at); else showLabel(selected, null);
}
function onPick(id, at) {
  if (mode === 'challenge') { answer(id); return; }
  if (!id) return;
  if (mode === 'tour') {
    if (state.tourKind === 'parts') goTour(TOUR.indexOf(id));
    return;
  }
  select(id);
  showLabel(id, at);
}

// ---------- Selecting a part ----------
function select(id, { fly = true, speak = true } = {}) {
  stopSpeech();
  selected = id;
  if (view) { view.setSelected(id); if (fly) view.flyTo(id); }
  labelAt = null;
  showLabel(id);
  renderList();
  if (mode === 'explore') renderExplore();
  updateSheet();
  if (speak && id) { const p = BY_ID[id]; announce(`${p.name}. ${p.does}`); }
}

// ---------- Listen: read a card aloud with the browser's own speech ----------
// Off until a learner presses Listen. Stops on Stop reading, Escape, or when
// the card changes. Long text is spoken a sentence at a time, because some
// browsers cut off a single long utterance.
const canSpeak = 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
let speaking = false, speakRun = 0;
const ICON_SPEAKER = '<svg class="listen__icon listen__icon--play" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false"><path d="M3 7.5h3l4-3.5v12l-4-3.5H3z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M13.5 7a4 4 0 0 1 0 6M15.5 5a7 7 0 0 1 0 10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
const ICON_STOP = '<svg class="listen__icon listen__icon--stop" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false"><rect x="5" y="5" width="10" height="10" rx="1" fill="currentColor"/></svg>';
function listenButton() {
  if (!canSpeak) return '';
  return `<button type="button" class="tl-btn tl-btn--secondary tl-btn--sm listen${speaking ? ' is-on' : ''}" data-listen>${ICON_SPEAKER}${ICON_STOP}<span class="listen__text">${speaking ? LISTEN.stop : LISTEN.start}</span></button>`;
}
function setSpeaking(on) {
  speaking = on;
  document.querySelectorAll('[data-listen]').forEach(b => {
    b.classList.toggle('is-on', on);
    b.querySelector('.listen__text').textContent = on ? LISTEN.stop : LISTEN.start;
  });
}
function stopSpeech() {
  if (!canSpeak) return;
  speakRun++;
  if (speaking || window.speechSynthesis.speaking || window.speechSynthesis.pending) window.speechSynthesis.cancel();
  if (speaking) setSpeaking(false);
}
function cardSpeech(card) {
  const copy = card.cloneNode(true);
  copy.querySelectorAll('[data-listen], .visually-hidden, .tl-label, .protein__key, .tl-btn-group').forEach(n => n.remove());
  return [...copy.querySelectorAll('h3, h4, p')]
    .map(el => el.textContent.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .map(t => /[.?!:]$/.test(t) ? t : t + '.')
    .join(' ');
}
function speakCard(card) {
  stopSpeech();
  const run = ++speakRun;
  const sentences = cardSpeech(card).match(/[^.?!]+[.?!]+["”’]?|[^.?!]+$/g) || [];
  if (!sentences.length) return;
  const voices = window.speechSynthesis.getVoices();
  const voice = voices.find(v => /^en(-|_)US/i.test(v.lang) && v.localService) || voices.find(v => /^en/i.test(v.lang));
  sentences.forEach((text, i) => {
    const u = new SpeechSynthesisUtterance(text.trim());
    u.lang = 'en-US'; u.rate = 0.95;
    if (voice) u.voice = voice;
    if (i === sentences.length - 1) u.onend = () => { if (run === speakRun) setSpeaking(false); };
    u.onerror = () => { if (run === speakRun) { speakRun++; window.speechSynthesis.cancel(); setSpeaking(false); } };
    window.speechSynthesis.speak(u);
  });
  setSpeaking(true);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-listen]'); if (!b) return;
  if (speaking) stopSpeech(); else speakCard(b.closest('.info'));
});
window.addEventListener('pagehide', stopSpeech);

function cardHTML(p, { headingLevel = 3, extra = '' } = {}) {
  const h = `h${headingLevel}`;
  const yes = p.animal === 'yes';
  return `<article class="info tl-card tl-card--accent">
    ${extra}
    <${h} class="info__name">${esc(p.name)}</${h}>
    ${listenButton()}
    <p class="info__does">${esc(p.does)}</p>
    <h4 class="info__sub">Think of it like</h4>
    <p class="info__like">${esc(p.like)}</p>
    <h4 class="info__sub">In animal cells?</h4>
    <p class="info__animal"><span class="tl-tag ${yes ? '' : 'tag--no'}">${yes ? 'Yes' : 'No'}</span> ${esc(p.animalText.replace(/^(Yes|No)\.\s*/, ''))}</p>
  </article>`;
}

function renderExplore() {
  const el = $('#explore-card');
  if (!selected) {
    el.innerHTML = `<div class="info tl-card tl-card--accent info--empty">
      <span class="tl-label">Start here</span>
      <h3 class="info__name">Pick a part</h3>
      <p class="info__does">Click any part of the cell, or choose one from the list. You’ll see what it does, what it’s like and whether animal cells have it too.</p>
      <div class="tl-btn-group"><button type="button" class="tl-btn tl-btn--primary" data-go="tour">Take the guided tour</button></div>
    </div>`;
    return;
  }
  el.innerHTML = cardHTML(BY_ID[selected], { extra: '<span class="tl-label">Cell part</span>' }) +
    `<div class="tl-btn-group info__actions"><button type="button" class="tl-btn tl-btn--quiet" id="btn-clear">Back to the whole cell</button></div>`;
}

// ---------- Parts list: the keyboard and screen reader way into every part ----------
function renderList() {
  const list = $('#parts-list');
  const focused = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.part : null;
  if (mode === 'challenge' && state.ch) {
    // Numbers only, matching the markers on the model. Names appear once found.
    const c = state.ch;
    const ids = Object.keys(c.nums).sort((a, b) => c.nums[a] - c.nums[b]);
    list.innerHTML = ids.map(id => {
      const p = BY_ID[id];
      const show = c.revealed.has(id);
      return `<li><button type="button" class="part-btn part-btn--quiz${show ? ' is-revealed' : ''}" data-part="${id}" aria-describedby="where-${id}">
        <span class="part-btn__num" aria-hidden="true">${c.nums[id]}</span>
        <span class="part-btn__name">Part ${c.nums[id]}${show ? `<span class="part-btn__found">: ${esc(shortName(p))}</span>` : ''}</span>
        <span class="visually-hidden" id="where-${id}">${esc(p.where)}</span>
      </button></li>`;
    }).join('');
  } else {
    const current = mode === 'tour' && state.tourKind === 'parts' ? TOUR[state.tour] : selected;
    list.innerHTML = TOUR.map((id, i) => {
      const p = BY_ID[id];
      const missing = animal && p.animal === 'no';
      return `<li><button type="button" class="part-btn${missing ? ' is-missing' : ''}" data-part="${p.id}" aria-pressed="${current === p.id}" aria-describedby="desc-${p.id}">
        <span class="part-btn__num" aria-hidden="true">${i + 1}</span>
        <span class="part-btn__swatch sw-${p.id}" aria-hidden="true"></span>
        <span class="part-btn__name">${esc(shortName(p))}</span>
        ${missing ? '<span class="part-btn__note">Not in animal cells</span>' : ''}
        <span class="visually-hidden" id="desc-${p.id}">${esc(p.does)}</span>
      </button></li>`;
    }).join('');
  }
  if (focused) { const b = list.querySelector(`[data-part="${focused}"]`); if (b) b.focus(); }
}
$('#parts-list').addEventListener('click', e => {
  const b = e.target.closest('.part-btn'); if (!b) return;
  const id = b.dataset.part;
  if (mode === 'challenge') { answer(id); return; }
  if (mode === 'tour') {
    if (state.tourKind !== 'parts') { state.tourKind = 'parts'; }
    goTour(TOUR.indexOf(id));
  } else select(id);
  // On a phone, bring the model back into view when a part is tapped in the list.
  if (narrowMQ.matches && e.detail > 0 && viewEl.getBoundingClientRect().bottom < 60) {
    viewEl.scrollIntoView({ block: 'start', behavior: view && view.reduced ? 'auto' : 'smooth' });
  }
});
$('#parts-list').addEventListener('focusin', e => {
  const b = e.target.closest('.part-btn'); if (!b || !view) return;
  if (mode !== 'challenge') { view.setHover(b.dataset.part); showLabel(b.dataset.part); }
});
$('#parts-list').addEventListener('focusout', () => { if (mode !== 'challenge' && view) { view.setHover(null); showLabel(selected); } });

// ---------- Modes ----------
function setMode(m) {
  stopSpeech();
  const was = mode;
  mode = m;
  document.querySelectorAll('.modes__btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
  ['explore', 'tour', 'challenge'].forEach(k => { $('#mode-' + k).hidden = k !== m; });
  document.body.dataset.mode = m;
  if (view) { view.setHover(null); if (view.setMarkers) view.setMarkers(m !== 'challenge'); }
  if (was === 'tour' && m !== 'tour' && view) view.setCargo(null);
  $('#parts-hint').textContent = m === 'challenge'
    ? 'Answer here too. Each number matches a number on the model, and a part’s name appears once you’ve found it.'
    : m === 'tour' ? 'Jump to any stop on the tour of the parts.' : 'Choose a part to see what it does. The numbers follow the tour.';
  $('#parts-h').textContent = m === 'challenge' ? 'Numbered parts' : 'Parts of the cell';
  if (m === 'explore') { renderExplore(); renderList(); }
  if (m === 'tour') startTour();
  if (m === 'challenge') startChallenge();
  if (m !== 'challenge') renderMarkers();
  sheetCollapsed = false;
  updateSheet();
}
document.querySelectorAll('.modes__btn').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
document.addEventListener('click', e => {
  const go = e.target.closest('[data-go]');
  if (go) {
    if (go.dataset.tour) state.tourKind = go.dataset.tour;
    setMode(go.dataset.go);
    const h = $('#mode-' + go.dataset.go + ' .focus-start'); if (h) h.focus();
  }
  if (e.target.closest('#btn-clear')) clearSelection(true);
});
function clearSelection(focusList) {
  select(null, { speak: false });
  if (view) view.flyTo(null);
  announce('Showing the whole cell.');
  if (focusList) $('#parts-h').focus();
}

// ---------- Tours: the parts of the cell, or follow a protein ----------
function startTour() {
  if (animal) setAnimal(false);
  renderTour({ focus: false });
}
function renderTour(opts) {
  if (state.tourKind === 'protein') goProtein(state.protein || 0, opts);
  else goTour(state.tour || 0, opts);
}
function tourPicker() {
  const k = state.tourKind;
  return `<div class="tour-pick" role="group" aria-label="Choose a tour">
    <button type="button" class="tour-pick__btn" data-tour-kind="parts" aria-pressed="${k === 'parts'}">Parts of the cell</button>
    <button type="button" class="tour-pick__btn" data-tour-kind="protein" aria-pressed="${k === 'protein'}">Follow a protein</button>
  </div>`;
}
$('#tour-body').addEventListener('click', e => {
  const b = e.target.closest('[data-tour-kind]'); if (!b) return;
  state.tourKind = b.dataset.tourKind;
  renderTour({ focus: false });
  const again = $(`[data-tour-kind="${state.tourKind}"]`); if (again) again.focus();
});
function tourNav(i, n, last, doneLabel) {
  return `<div class="tl-btn-group tour__nav">
      <button type="button" class="tl-btn tl-btn--secondary" id="tour-back" ${i === 0 ? 'disabled' : ''}>Back</button>
      ${last ? `<button type="button" class="tl-btn tl-btn--primary" id="tour-done">${doneLabel}</button>` : '<button type="button" class="tl-btn tl-btn--primary" id="tour-next">Next</button>'}
    </div>`;
}
function progress(label, i, n) {
  return `<div class="tour__top">
      <p class="tour__count" id="tour-count">${label} ${i + 1} of ${n}</p>
      <div class="tl-progress" role="progressbar" aria-labelledby="tour-count" aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${i + 1}"><span class="tl-progress__bar" style="width:${((i + 1) / n) * 100}%"></span></div>
    </div>`;
}
function keepNavFocus(prevFocus, i, last) {
  if (!/^tour-(next|back|done)$/.test(prevFocus)) return;
  const btn = prevFocus === 'tour-back' && i > 0 ? $('#tour-back') : (last ? $('#tour-done') : $('#tour-next'));
  if (btn) btn.focus();
}
function goTour(i, { focus = true } = {}) {
  if (i < 0 || i >= TOUR.length) return;
  state.tourKind = 'parts';
  state.tour = i;
  const p = BY_ID[TOUR[i]];
  const prevFocus = document.activeElement ? document.activeElement.id : '';
  if (view) view.setCargo(null);
  select(p.id, { speak: false });
  const last = i === TOUR.length - 1;
  $('#tour-body').innerHTML = tourPicker() + progress('Stop', i, TOUR.length) +
    cardHTML(p, { extra: `<p class="tour__line focus-start" tabindex="-1">${esc(p.tour)}</p>` }) +
    tourNav(i, TOUR.length, last, 'Finish the tour');
  $('#tour-back').addEventListener('click', () => goTour(state.tour - 1));
  if (last) $('#tour-done').addEventListener('click', finishTour);
  else $('#tour-next').addEventListener('click', () => goTour(state.tour + 1));
  setSheetTitle(`Stop ${i + 1} of ${TOUR.length}: ${shortName(p)}`);
  announce(`Stop ${i + 1} of ${TOUR.length}. ${p.name}. ${p.tour} ${p.does}`);
  if (focus) keepNavFocus(prevFocus, i, last);
}
function goProtein(i, { focus = true } = {}) {
  if (i < 0 || i >= PROTEIN_TOUR.length) return;
  state.tourKind = 'protein';
  state.protein = i;
  const s = PROTEIN_TOUR[i];
  const prevFocus = document.activeElement ? document.activeElement.id : '';
  select(s.part, { speak: false, fly: false });
  if (view) { view.setCargo(i); view.flyTo('protein-' + i); }
  const last = i === PROTEIN_TOUR.length - 1;
  const part = BY_ID[s.part];
  $('#tour-body').innerHTML = tourPicker() + progress('Step', i, PROTEIN_TOUR.length) +
    `<article class="info tl-card tl-card--accent">
      <span class="tl-label">${esc(shortName(part))}</span>
      <h3 class="info__name focus-start" tabindex="-1">${esc(s.title)}</h3>
      ${listenButton()}
      <p class="info__does">${esc(s.text)}</p>
      ${view && view.kind === '3d' ? `<p class="protein__key"><span class="protein__dot" aria-hidden="true"></span>${i < 2 ? PROTEIN_KEY.copy : PROTEIN_KEY.protein}</p>` : ''}
    </article>` + tourNav(i, PROTEIN_TOUR.length, last, 'Finish');
  $('#tour-back').addEventListener('click', () => goProtein(state.protein - 1));
  if (last) $('#tour-done').addEventListener('click', finishProtein);
  else $('#tour-next').addEventListener('click', () => goProtein(state.protein + 1));
  setSheetTitle(`Step ${i + 1} of ${PROTEIN_TOUR.length}: ${s.title}`);
  announce(`Step ${i + 1} of ${PROTEIN_TOUR.length}. ${s.title}. ${s.text}`);
  if (focus) keepNavFocus(prevFocus, i, last);
}
function finishCard(label, title, body, again) {
  select(null, { speak: false });
  if (view) { view.setCargo(null); view.flyTo(null); }
  $('#tour-body').innerHTML = tourPicker() + `<div class="info tl-card tl-card--accent">
    <span class="tl-label">${label}</span>
    <h3 class="info__name focus-start" tabindex="-1">${title}</h3>
    <p class="info__does">${body}</p>
    <div class="tl-btn-group"><button type="button" class="tl-btn tl-btn--primary" data-go="challenge">Try the find-it challenge</button><button type="button" class="tl-btn tl-btn--secondary" id="tour-again">${again}</button></div>
  </div>`;
  $('#tour-body .focus-start').focus();
  setSheetTitle(label);
  announce(`${label}. ${title}.`);
}
function finishTour() {
  state.tour = 0;
  finishCard('Tour complete', `You’ve visited all ${TOUR.length} parts`,
    'You worked from the outside in, met the parts that make and ship proteins, and saw where the cell gets its energy. Next, follow a protein on its whole journey, or see what you remember.', 'Start the tour again');
  $('#tour-again').addEventListener('click', () => goTour(0));
}
function finishProtein() {
  state.protein = 0;
  finishCard('Journey complete', 'You followed a protein out of the cell',
    'Nucleus, ribosome, rough ER, Golgi, membrane: five parts working in order, like stations on an assembly line.', 'Follow it again');
  $('#tour-again').addEventListener('click', () => goProtein(0));
}

// ---------- Find-it challenge ----------
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function startChallenge() {
  if (animal) setAnimal(false);
  select(null, { speak: false, fly: false });
  if (view) view.flyTo(null);
  // The first question is always the energy one; five more are drawn at random.
  const qs = [CHALLENGE[0], ...shuffle(CHALLENGE.slice(1)).slice(0, 5)];
  // Fresh numbers every round, so learners find parts instead of remembering numbers.
  const nums = {};
  shuffle(TOUR.slice()).forEach((id, i) => { nums[id] = i + 1; });
  state.ch = { qs, i: 0, score: 0, tries: 0, solved: false, nums, revealed: new Set(), missed: [] };
  renderQuestion();
  renderList();
  renderMarkers();
}
function renderQuestion(feedback = '') {
  const c = state.ch;
  if (c.i >= c.qs.length) return renderChallengeEnd();
  const q = c.qs[c.i];
  $('#challenge-body').innerHTML = `
    <div class="info tl-card tl-card--accent challenge">
      <p class="tour__count">Question ${c.i + 1} of ${c.qs.length}<span class="challenge__score"> · ${c.score} found on the first try</span></p>
      <h3 class="challenge__q focus-start" tabindex="-1">${esc(q.q)}</h3>
      <p class="challenge__how">Click it in the model, or choose its number from the list.</p>
      <div class="challenge__feedback" id="ch-feedback" aria-live="off">${feedback}</div>
      <div class="tl-btn-group" id="ch-actions"></div>
    </div>`;
  setSheetTitle(`Question ${c.i + 1} of ${c.qs.length}`);
}
function answer(id) {
  const c = state.ch;
  if (!c || c.solved || c.i >= c.qs.length || !id) return;
  const q = c.qs[c.i];
  const p = BY_ID[id];
  c.tries++;
  c.revealed.add(id);
  const fb = $('#ch-feedback');
  if (id === q.answer) {
    c.solved = true;
    if (c.tries === 1) c.score++; else c.missed.push(q.answer);
    select(id, { speak: false });
    fb.innerHTML = `<p class="tl-quiz__feedback is-correct"><strong>Correct.</strong> Part ${c.nums[id]} is ${esc(p.the)}: ${esc(p.job)}.</p>`;
    const last = c.i === c.qs.length - 1;
    $('#ch-actions').innerHTML = `<button type="button" class="tl-btn tl-btn--primary" id="ch-next">${last ? 'See how you did' : 'Next question'}</button>`;
    $('#ch-next').addEventListener('click', () => {
      c.i++; c.tries = 0; c.solved = false;
      select(null, { speak: false, fly: false });
      if (view) view.flyTo(null);
      renderQuestion();
      renderMarkers();
      const h = $('#challenge-body .focus-start'); if (h) h.focus();
      if (c.i < c.qs.length) announce(`Question ${c.i + 1} of ${c.qs.length}. ${c.qs[c.i].q}`);
    });
    $('.challenge__score').textContent = ` · ${c.score} found on the first try`;
    announce(`Correct. Part ${c.nums[id]} is ${p.the}: ${p.job}.`);
    if (document.activeElement && document.activeElement.closest('#parts-list')) $('#ch-next').focus();
  } else {
    if (view) {
      view.setHover(id);
      setTimeout(() => { if (!c.solved && view) view.setHover(null); }, 900);
    }
    showLabel(id);
    setTimeout(() => { if (!c.solved && labelFor === id) { labelEl.hidden = true; labelFor = null; } }, 1600);
    fb.innerHTML = `<p class="tl-quiz__feedback is-incorrect"><strong>Not quite.</strong> Part ${c.nums[id]} is ${esc(p.the)}: ${esc(p.job)}. Try again.</p>`;
    announce(`Not quite. Part ${c.nums[id]} is ${p.the}: ${p.job}. Try again.`);
  }
  renderList();
  renderMarkers();
}
function renderChallengeEnd() {
  const c = state.ch;
  const msg = c.score === c.qs.length ? 'You found every one on the first try. You know your way around a plant cell.'
    : c.score >= 4 ? 'Strong work. Take the tour again to firm up the ones that tripped you up.'
      : 'Good start. Every miss showed you where a part really is. Try the tour, then have another go.';
  $('#challenge-body').innerHTML = `<div class="info tl-card tl-card--accent">
    <span class="tl-label">Challenge complete</span>
    <h3 class="info__name focus-start" tabindex="-1">You found ${c.score} of ${c.qs.length} on the first try</h3>
    <p class="info__does">${msg}</p>
    <div class="tl-btn-group"><button type="button" class="tl-btn tl-btn--primary" id="ch-again">Play again</button><button type="button" class="tl-btn tl-btn--secondary" data-go="explore">Back to exploring</button></div>
    <section class="results" aria-labelledby="results-h">
      <h4 class="info__sub" id="results-h">${RESULTS.title}</h4>
      <p class="results__text">${RESULTS.text}</p>
      <div class="tl-field" id="results-field">
        <label class="tl-label-text" for="results-name">${RESULTS.nameLabel}</label>
        <input class="tl-input" id="results-name" type="text" autocomplete="off" spellcheck="false" maxlength="60">
        <p class="tl-error-message" id="results-error" hidden>${RESULTS.needName}</p>
      </div>
      <div class="tl-field">
        <label class="tl-label-text" for="results-out">${RESULTS.previewLabel}</label>
        <textarea class="tl-input results__out" id="results-out" readonly rows="5"></textarea>
      </div>
      <button type="button" class="tl-btn tl-btn--secondary" id="results-copy">${RESULTS.copy}</button>
      <p class="results__status" id="results-status" role="status"></p>
    </section>
  </div>`;
  wireResults(c);
  $('#ch-again').addEventListener('click', () => { startChallenge(); $('#challenge-body .focus-start').focus(); });
  $('#challenge-body .focus-start').focus();
  setSheetTitle('Challenge complete');
  announce(`Challenge complete. You found ${c.score} of ${c.qs.length} on the first try.`);
}

// ---------- Challenge results to paste into the class LMS ----------
// Plain text only. Nothing is stored or sent: the text lives on this page until
// the learner copies it.
function resultsText(c, name) {
  const date = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const missed = c.missed.map(id => shortName(BY_ID[id]));
  return [
    RESULTS.heading,
    `Name: ${name || ''}`,
    `Date: ${date}`,
    `Score: ${c.score} of ${c.qs.length} found on the first try`,
    `Missed on the first try: ${missed.length ? missed.join(', ') : RESULTS.missedNone}`
  ].join('\n');
}
function wireResults(c) {
  const name = $('#results-name'), out = $('#results-out'), status = $('#results-status');
  const field = $('#results-field'), err = $('#results-error');
  const refresh = () => { out.value = resultsText(c, name.value.trim()); };
  const showError = on => {
    field.classList.toggle('tl-field--error', on);
    err.hidden = !on;
    if (on) name.setAttribute('aria-describedby', 'results-error'); else name.removeAttribute('aria-describedby');
    name.setAttribute('aria-invalid', String(on));
  };
  refresh();
  name.addEventListener('input', () => { refresh(); status.textContent = ''; if (name.value.trim()) showError(false); });
  $('#results-copy').addEventListener('click', async () => {
    if (!name.value.trim()) { showError(true); name.focus(); status.textContent = ''; return; }
    refresh();
    let done = false;
    try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(out.value); done = true; } } catch (e) { done = false; }
    if (!done) {
      out.focus(); out.select();
      try { done = document.execCommand('copy'); } catch (e) { done = false; }
    }
    status.textContent = done ? RESULTS.copied : RESULTS.copyFailed;
  });
}

// ---------- Phone bottom sheet ----------
// On narrow screens the card for the current activity rides in a sheet at the
// bottom of the screen, so the model stays in view while you read.
let sheetCollapsed = false;
function sheetActive() { return narrowMQ.matches && (mode !== 'explore' || !!selected); }
let sheetWasOn = false;
function updateSheet() {
  const on = sheetActive();
  // When the sheet first opens, slide the model up so the sheet doesn't cover it.
  if (on && !sheetWasOn) {
    requestAnimationFrame(() => {
      const r = viewEl.getBoundingClientRect();
      const sheetTop = window.innerHeight * 0.54;
      if (r.bottom > sheetTop || r.top < 0) window.scrollBy({ top: r.top - 8, behavior: view && view.reduced ? 'auto' : 'smooth' });
    });
  }
  sheetWasOn = on;
  document.body.classList.toggle('sheet-on', on);
  document.body.classList.toggle('sheet-collapsed', on && sheetCollapsed);
  document.querySelectorAll('.sheet-bar__toggle').forEach(b => {
    b.setAttribute('aria-expanded', String(!sheetCollapsed));
    b.textContent = sheetCollapsed ? 'Show' : 'Hide';
  });
  if (mode === 'explore' && selected) setSheetTitle(shortName(BY_ID[selected]));
}
function setSheetTitle(t) { document.querySelectorAll('.sheet-bar__title').forEach(el => { el.textContent = t; }); }
document.querySelectorAll('.sheet-bar__toggle').forEach(b => b.addEventListener('click', () => { sheetCollapsed = !sheetCollapsed; updateSheet(); }));
narrowMQ.addEventListener('change', updateSheet);
$('#sheet-close').addEventListener('click', () => clearSelection(false));

// ---------- Toggles ----------
function setAnimal(on) {
  animal = on;
  $('#btn-animal').setAttribute('aria-pressed', String(on));
  $('#animal-note').hidden = !on;
  if (view) view.setAnimal(on);
  if (on && selected && BY_ID[selected].animal === 'no') select(null, { speak: false });
  renderList();
}
let togglesReady = false;
function setupToggles() {
  const motionBtn = $('#btn-motion'), powerBtn = $('#btn-power');
  if (view.kind === '2d') {
    motionBtn.hidden = true; powerBtn.hidden = true;
  } else {
    motionBtn.hidden = !!view.reduced;
    motionBtn.setAttribute('aria-pressed', String(!view.motion));
    if (store.get('plantcell.lowpower') === '1') { view.setLowPower(true); powerBtn.setAttribute('aria-pressed', 'true'); }
    else autoLowPower();
  }
  if (togglesReady) return;
  togglesReady = true;
  $('#btn-reset').addEventListener('click', () => {
    if (mode === 'explore') clearSelection(false);
    else if (view) view.flyTo(null);
  });
  $('#btn-animal').addEventListener('click', () => {
    if (mode === 'challenge') { announce('Finish or leave the challenge to compare cells.'); return; }
    if (mode === 'tour') setMode('explore');
    setAnimal(!animal);
    announce(animal ? `Animal cell view. The cell wall, chloroplasts and large central vacuole have faded out. ${ANIMAL_SHAPE} ${ANIMAL_EXTRA}` : 'Plant cell view. All parts are showing.');
  });
  motionBtn.addEventListener('click', () => {
    const paused = motionBtn.getAttribute('aria-pressed') !== 'true';
    motionBtn.setAttribute('aria-pressed', String(paused));
    view.setMotion(!paused);
  });
  powerBtn.addEventListener('click', () => {
    const on = powerBtn.getAttribute('aria-pressed') !== 'true';
    powerBtn.setAttribute('aria-pressed', String(on));
    view.setLowPower(on);
    store.set('plantcell.lowpower', on ? '1' : '0');
  });
}
function autoLowPower() {
  if (store.get('plantcell.lowpower') === '0') return; // they turned it off themselves
  setTimeout(() => {
    const t = view.sampleFrameTime && view.sampleFrameTime();
    if (t && t > 0.034) {
      view.setLowPower(true);
      $('#btn-power').setAttribute('aria-pressed', 'true');
      announce('Low power is on to keep the model running smoothly.');
    }
  }, 2500);
}

// ---------- Keyboard on the model ----------
viewEl.addEventListener('keydown', e => {
  if (!view || view.kind !== '3d') return;
  const step = 0.14;
  const k = e.key;
  if (k === 'ArrowLeft') view.orbit(-step, 0);
  else if (k === 'ArrowRight') view.orbit(step, 0);
  else if (k === 'ArrowUp') view.orbit(0, -step);
  else if (k === 'ArrowDown') view.orbit(0, step);
  else if (k === '+' || k === '=') view.zoom(0.85);
  else if (k === '-' || k === '_') view.zoom(1.18);
  else if (k === 'Home' || k === '0') view.flyTo(selected);
  else return;
  e.preventDefault();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && speaking) { stopSpeech(); return; }
  if (e.key === 'Escape' && mode === 'explore' && selected) clearSelection(false);
});

// ---------- Start ----------
$('#animal-shape').textContent = `${ANIMAL_SHAPE} ${ANIMAL_EXTRA}`;
renderList();
renderExplore();
document.body.dataset.mode = mode;
startView();
window.__plantCell = { get view() { return view; }, select, setMode, answer, goProtein, get state() { return state; } };
