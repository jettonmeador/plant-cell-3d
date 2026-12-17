// App wiring: parts list, info card, guided tour, find-it challenge, toggles.
import { PARTS, BY_ID, TOUR, CHALLENGE, shortName } from './content.js';
import { createScene3D, webglAvailable } from './scene3d.js';
import { createDiagram2D } from './diagram2d.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const viewEl = $('#view');
const labelEl = $('#label');
const announceEl = $('#announce');
const params = new URLSearchParams(location.search);
const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } } };

let view = null;
let mode = 'explore';
let selected = null;
let animal = false;
const state = { tour: 0, ch: null };

// ---------- Announcements for screen readers ----------
let announceTimer;
function announce(text) {
  announceEl.textContent = '';
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => { announceEl.textContent = text; }, 60);
}

// ---------- View (3D, or the 2D diagram as a fallback) ----------
function startView() {
  const want2d = params.get('view') === '2d';
  if (!want2d && webglAvailable()) {
    try { view = createScene3D(viewEl, { onFail: fallBackTo2D }); } catch (e) { console.warn(e); view = null; }
  }
  if (!view) {
    view = createDiagram2D(viewEl);
    document.body.classList.add('is-2d');
    viewEl.setAttribute('aria-roledescription', 'diagram');
    viewEl.removeAttribute('role');
    viewEl.removeAttribute('tabindex');
    $('#view-help').textContent = want2d
      ? 'This is the flat diagram. The numbers match the parts list.'
      : 'Your device can’t show the 3D model, so here’s a flat diagram instead. The numbers match the parts list.';
    const sw = $('#view-switch');
    if (want2d) { sw.textContent = 'Show the 3D model'; sw.href = location.pathname; } else sw.parentElement.hidden = true;
  }
  $('#loading').remove();
  view.onHover(onHover);
  view.onPick(onPick);
  view.onFrame(positionLabel);
  view.setAnimal(animal);
  if (view.kind === '2d' && view.setMarkers) view.setMarkers(mode !== 'challenge');
  setupToggles();
}
function fallBackTo2D() {
  if (view && view.kind === '2d') return;
  try { view.destroy(); } catch (e) { /* context already gone */ }
  view = null;
  params.set('view', '2d-auto');
  view = createDiagram2D(viewEl);
  document.body.classList.add('is-2d');
  viewEl.removeAttribute('role'); viewEl.removeAttribute('tabindex');
  $('#view-help').textContent = 'The 3D model stopped working on this device, so here’s a flat diagram instead. The numbers match the parts list.';
  view.onHover(onHover); view.onPick(onPick); view.onFrame(positionLabel);
  view.setAnimal(animal);
  if (selected) view.setSelected(selected);
  setupToggles();
}

// ---------- Label chip ----------
let labelFor = null, labelAt = null;
function showLabel(id, at) {
  if (!id || (mode === 'challenge' && !(state.ch && state.ch.solved))) { labelEl.hidden = true; labelFor = null; return; }
  labelFor = id; labelAt = at || null;
  labelEl.textContent = shortName(BY_ID[id]);
  labelEl.hidden = false;
  positionLabel();
}
function positionLabel() {
  if (!labelFor) return;
  const p = labelAt || view.screenPos(labelFor);
  if (!p) { labelEl.hidden = true; return; }
  const w = viewEl.clientWidth;
  const lw = labelEl.offsetWidth;
  const x = Math.max(8, Math.min(w - lw - 8, p.x - lw / 2));
  const y = Math.max(8, p.y - labelEl.offsetHeight - 14);
  labelEl.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  labelEl.hidden = false;
}

// ---------- Hover and pick from the model ----------
let hoverId = null;
function onHover(id, at) {
  if (id === hoverId && id) { labelAt = at; positionLabel(); return; }
  hoverId = id;
  if (mode !== 'challenge') view.setHover(id);
  viewEl.style.cursor = id ? 'pointer' : '';
  if (id) showLabel(id, at); else showLabel(selected, null);
}
function onPick(id, at) {
  if (mode === 'challenge') { answer(id); return; }
  if (!id) return;
  if (mode === 'tour') { goTour(TOUR.indexOf(id)); return; }
  select(id);
  showLabel(id, at);
}

// ---------- Selecting a part ----------
function select(id, { fly = true, speak = true } = {}) {
  selected = id;
  view.setSelected(id);
  if (fly) view.flyTo(id);
  labelAt = null;
  showLabel(id);
  renderList();
  if (mode === 'explore') renderExplore();
  if (speak && id) { const p = BY_ID[id]; announce(`${p.name}. ${p.does}`); }
}

function cardHTML(p, { headingLevel = 3, extra = '' } = {}) {
  const h = `h${headingLevel}`;
  const yes = p.animal === 'yes';
  return `<article class="info tl-card tl-card--accent">
    ${extra}
    <${h} class="info__name">${esc(p.name)}</${h}>
    <p class="info__does">${esc(p.does)}</p>
    <h4 class="info__sub">Think of it like</h4>
    <p class="info__like">${esc(p.like)}</p>
    <h4 class="info__sub">In animal cells?</h4>
    <p class="info__animal"><span class="tl-tag ${yes ? '' : 'tag--no'}">${yes ? 'Yes' : 'No'}</span> ${esc(p.animalText.replace(/^(Yes|No|Not like this one)\.\s*/, m => (m.startsWith('Not like') ? m : '')))}</p>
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

// ---------- Parts list (the keyboard way into every part) ----------
function renderList() {
  const list = $('#parts-list');
  const focused = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.part : null;
  const ordered = TOUR.map(id => BY_ID[id]);
  list.innerHTML = ordered.map((p, i) => {
    const missing = animal && p.animal === 'no';
    const current = mode === 'tour' ? TOUR[state.tour] === p.id : selected === p.id;
    return `<li><button type="button" class="part-btn${missing ? ' is-missing' : ''}" data-part="${p.id}" aria-pressed="${current}" aria-describedby="desc-${p.id}">
      <span class="part-btn__num" aria-hidden="true">${i + 1}</span>
      <span class="part-btn__swatch sw-${p.id}" aria-hidden="true"></span>
      <span class="part-btn__name">${esc(shortName(p))}</span>
      ${missing ? '<span class="part-btn__note">Not in animal cells</span>' : ''}
      <span class="visually-hidden" id="desc-${p.id}">${esc(p.does)}</span>
    </button></li>`;
  }).join('');
  if (focused) { const b = list.querySelector(`[data-part="${focused}"]`); if (b) b.focus(); }
}
$('#parts-list').addEventListener('click', e => {
  const b = e.target.closest('.part-btn'); if (!b) return;
  const id = b.dataset.part;
  if (mode === 'challenge') answer(id);
  else if (mode === 'tour') goTour(TOUR.indexOf(id));
  else select(id);
});
$('#parts-list').addEventListener('focusin', e => {
  const b = e.target.closest('.part-btn'); if (!b) return;
  if (mode !== 'challenge') { view.setHover(b.dataset.part); showLabel(b.dataset.part); }
});
$('#parts-list').addEventListener('focusout', () => { if (mode !== 'challenge') { view.setHover(null); showLabel(selected); } });

// ---------- Modes ----------
function setMode(m) {
  mode = m;
  document.querySelectorAll('.modes__btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
  ['explore', 'tour', 'challenge'].forEach(k => { $('#mode-' + k).hidden = k !== m; });
  document.body.dataset.mode = m;
  if (view && view.setMarkers) view.setMarkers(m !== 'challenge');
  view.setHover(null);
  $('#parts-hint').textContent = m === 'challenge'
    ? 'You can answer by choosing a part here, too.'
    : m === 'tour' ? 'Jump to any stop on the tour.' : 'Choose a part to see what it does. The numbers follow the tour.';
  if (m === 'explore') { renderExplore(); renderList(); }
  if (m === 'tour') startTour();
  if (m === 'challenge') startChallenge();
}
document.querySelectorAll('.modes__btn').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
document.addEventListener('click', e => {
  const go = e.target.closest('[data-go]');
  if (go) { setMode(go.dataset.go); const h = $('#mode-' + go.dataset.go + ' .focus-start'); if (h) h.focus(); }
  if (e.target.closest('#btn-clear')) clearSelection(true);
});
function clearSelection(focusList) {
  select(null, { speak: false });
  view.flyTo(null);
  announce('Showing the whole cell.');
  if (focusList) $('#parts-h').focus();
}

// ---------- Guided tour ----------
function startTour() {
  if (animal) setAnimal(false);
  goTour(state.tour || 0, { focus: false });
}
function goTour(i, { focus = true } = {}) {
  if (i < 0 || i >= TOUR.length) return;
  state.tour = i;
  const p = BY_ID[TOUR[i]];
  const prevFocus = document.activeElement ? document.activeElement.id : '';
  select(p.id, { speak: false });
  const last = i === TOUR.length - 1;
  $('#tour-body').innerHTML = `
    <div class="tour__top">
      <p class="tour__count" id="tour-count">Stop ${i + 1} of ${TOUR.length}</p>
      <div class="tl-progress" role="progressbar" aria-labelledby="tour-count" aria-valuemin="1" aria-valuemax="${TOUR.length}" aria-valuenow="${i + 1}"><span class="tl-progress__bar" style="width:${((i + 1) / TOUR.length) * 100}%"></span></div>
    </div>
    ${cardHTML(p, { extra: `<p class="tour__line focus-start" tabindex="-1">${esc(p.tour)}</p>` })}
    <div class="tl-btn-group tour__nav">
      <button type="button" class="tl-btn tl-btn--secondary" id="tour-back" ${i === 0 ? 'disabled' : ''}>Back</button>
      ${last ? '<button type="button" class="tl-btn tl-btn--primary" id="tour-done">Finish the tour</button>' : '<button type="button" class="tl-btn tl-btn--primary" id="tour-next">Next</button>'}
    </div>`;
  $('#tour-back').addEventListener('click', () => goTour(state.tour - 1));
  if (last) $('#tour-done').addEventListener('click', finishTour);
  else $('#tour-next').addEventListener('click', () => goTour(state.tour + 1));
  announce(`Stop ${i + 1} of ${TOUR.length}. ${p.name}. ${p.tour} ${p.does}`);
  // Keep keyboard focus on the Back / Next button the learner was using.
  if (focus && /^tour-(next|back|done)$/.test(prevFocus)) {
    const btn = prevFocus === 'tour-back' && i > 0 ? $('#tour-back') : (last ? $('#tour-done') : $('#tour-next'));
    btn.focus();
  }
}
function finishTour() {
  state.tour = 0;
  select(null, { speak: false });
  view.flyTo(null);
  $('#tour-body').innerHTML = `<div class="info tl-card tl-card--accent">
    <span class="tl-label">Tour complete</span>
    <h3 class="info__name focus-start" tabindex="-1">You’ve visited all ${TOUR.length} parts</h3>
    <p class="info__does">You followed a protein from the nucleus to the Golgi and saw where the cell gets its energy. Ready to see what you remember?</p>
    <div class="tl-btn-group"><button type="button" class="tl-btn tl-btn--primary" data-go="challenge">Try the find-it challenge</button><button type="button" class="tl-btn tl-btn--secondary" id="tour-again">Start the tour again</button></div>
  </div>`;
  $('#tour-again').addEventListener('click', () => goTour(0));
  $('#tour-body .focus-start').focus();
  announce('Tour complete. You’ve visited all 12 parts.');
}

// ---------- Find-it challenge ----------
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function startChallenge() {
  if (animal) setAnimal(false);
  select(null, { speak: false, fly: false });
  view.flyTo(null);
  // The first question is always the energy one; five more are drawn at random.
  const qs = [CHALLENGE[0], ...shuffle(CHALLENGE.slice(1)).slice(0, 5)];
  state.ch = { qs, i: 0, score: 0, tries: 0, solved: false };
  renderQuestion();
}
function renderQuestion(feedback = '') {
  const c = state.ch;
  if (c.i >= c.qs.length) return renderChallengeEnd();
  const q = c.qs[c.i];
  $('#challenge-body').innerHTML = `
    <div class="info tl-card tl-card--accent challenge">
      <p class="tour__count">Question ${c.i + 1} of ${c.qs.length}<span class="challenge__score"> · ${c.score} found on the first try</span></p>
      <h3 class="challenge__q focus-start" tabindex="-1">${esc(q.q)}</h3>
      <p class="challenge__how">Click it in the model, or choose it from the parts list.</p>
      <div class="challenge__feedback" id="ch-feedback">${feedback}</div>
      <div class="tl-btn-group" id="ch-actions"></div>
    </div>`;
}
function answer(id) {
  const c = state.ch;
  if (!c || c.solved || c.i >= c.qs.length || !id) return;
  const q = c.qs[c.i];
  const p = BY_ID[id];
  c.tries++;
  const fb = $('#ch-feedback');
  if (id === q.answer) {
    c.solved = true;
    if (c.tries === 1) c.score++;
    select(id, { speak: false });
    fb.innerHTML = `<p class="tl-quiz__feedback is-correct"><strong>Correct.</strong> That’s ${esc(p.the)}: ${esc(p.job)}.</p>`;
    const last = c.i === c.qs.length - 1;
    $('#ch-actions').innerHTML = `<button type="button" class="tl-btn tl-btn--primary" id="ch-next">${last ? 'See how you did' : 'Next question'}</button>`;
    $('#ch-next').addEventListener('click', () => {
      c.i++; c.tries = 0; c.solved = false;
      select(null, { speak: false, fly: false });
      view.flyTo(null);
      renderQuestion();
      const h = $('#challenge-body .focus-start'); if (h) h.focus();
      if (c.i < c.qs.length) announce(`Question ${c.i + 1} of ${c.qs.length}. ${c.qs[c.i].q}`);
    });
    $('.challenge__score').textContent = ` · ${c.score} found on the first try`;
    announce(`Correct. That’s ${p.the}: ${p.job}.`);
    if (document.activeElement && document.activeElement.closest('#parts-list')) $('#ch-next').focus();
  } else {
    view.setHover(id);
    setTimeout(() => { if (!c.solved) view.setHover(null); }, 900);
    labelFor = id; labelEl.textContent = shortName(p); labelAt = null; positionLabel();
    setTimeout(() => { if (!c.solved) { labelEl.hidden = true; labelFor = null; } }, 1400);
    fb.innerHTML = `<p class="tl-quiz__feedback is-incorrect"><strong>Not quite.</strong> That’s ${esc(p.the)}: ${esc(p.job)}. Try again.</p>`;
    announce(`Not quite. That’s ${p.the}: ${p.job}. Try again.`);
  }
}
function renderChallengeEnd() {
  const c = state.ch;
  const msg = c.score === c.qs.length ? 'You found every one on the first try. You know your way around a plant cell.'
    : c.score >= 4 ? 'Strong work. Take the tour again to firm up the ones that tripped you up.'
      : 'Good start. Every miss taught you where a part really is. Try the tour, then have another go.';
  $('#challenge-body').innerHTML = `<div class="info tl-card tl-card--accent">
    <span class="tl-label">Challenge complete</span>
    <h3 class="info__name focus-start" tabindex="-1">You found ${c.score} of ${c.qs.length} on the first try</h3>
    <p class="info__does">${msg}</p>
    <div class="tl-btn-group"><button type="button" class="tl-btn tl-btn--primary" id="ch-again">Play again</button><button type="button" class="tl-btn tl-btn--secondary" data-go="explore">Back to exploring</button></div>
  </div>`;
  $('#ch-again').addEventListener('click', () => { startChallenge(); $('#challenge-body .focus-start').focus(); });
  $('#challenge-body .focus-start').focus();
  announce(`Challenge complete. You found ${c.score} of ${c.qs.length} on the first try.`);
}

// ---------- Toggles ----------
function setAnimal(on) {
  animal = on;
  $('#btn-animal').setAttribute('aria-pressed', String(on));
  $('#animal-note').hidden = !on;
  view.setAnimal(on);
  if (on && selected && BY_ID[selected].animal === 'no') { select(null, { speak: false }); }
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
    const lp = store.get('plantcell.lowpower') === '1';
    if (lp) { view.setLowPower(true); powerBtn.setAttribute('aria-pressed', 'true'); }
    else autoLowPower();
  }
  if (togglesReady) return;
  togglesReady = true;
  $('#btn-reset').addEventListener('click', () => { clearSelection(false); });
  $('#btn-animal').addEventListener('click', () => {
    if (mode === 'challenge') { announce('Finish or leave the challenge to compare cells.'); return; }
    if (mode === 'tour') setMode('explore');
    setAnimal(!animal);
    announce(animal ? 'Animal cell view. The cell wall, chloroplasts and large central vacuole have faded out.' : 'Plant cell view. All parts are showing.');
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
  if (e.key === 'Escape' && mode === 'explore' && selected) clearSelection(false);
});

// ---------- Start ----------
renderList();
renderExplore();
document.body.dataset.mode = mode;
startView();
window.__plantCell = { get view() { return view; }, select, setMode, answer, get state() { return state; } };
