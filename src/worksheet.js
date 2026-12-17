// Builds the printable worksheet from the same content as the app.
import { PARTS, BY_ID, TOUR, WORKSHEET as W, shortName } from './content.js';
import { diagramMarkup } from './diagram2d.js';

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const LETTERS = 'ABCDEFGHIJKL';
// A fixed shuffle so every printed copy matches the answer key.
const JOB_ORDER = ['vacuole', 'ribosomes', 'cell-wall', 'golgi', 'chloroplasts', 'nucleolus', 'cytoplasm', 'mitochondria', 'cell-membrane', 'smooth-er', 'nucleus', 'rough-er'];
const letterOf = id => LETTERS[JOB_ORDER.indexOf(id)];
const parts = TOUR.map(id => BY_ID[id]);
// The diagram gets its own fixed numbering, so it can't be copied from the app's parts list.
const LABEL_ORDER = ['golgi', 'cell-wall', 'mitochondria', 'vacuole', 'nucleolus', 'cytoplasm', 'chloroplasts', 'rough-er', 'cell-membrane', 'ribosomes', 'nucleus', 'smooth-er'];
const labelNum = Object.fromEntries(LABEL_ORDER.map((id, i) => [id, i + 1]));
const bank = PARTS.map(p => p.name).sort((a, b) => a.localeCompare(b));

const section = (title, body, text) => `<section class="ws-section">
  <h2 class="tl-h4 ws-h">${title}</h2>${text ? `<p class="ws-text">${text}</p>` : ''}${body}</section>`;

const part1 = section(W.part1.title, `
  <div class="ws-diagram">${diagramMarkup({ idPrefix: 'ws', numbers: labelNum, title: 'Plant cell diagram with 12 numbered parts', desc: 'A cross-section of a box-shaped plant cell. Each part has a number from 1 to 12 for you to label.' })}</div>
  <p class="ws-bank"><span class="ws-bank__title">Word bank:</span> ${bank.map(esc).join(' · ')}</p>
  <ol class="ws-blanks">${parts.map((p, i) => `<li class="ws-blank"><label for="l${i + 1}"><span class="visually-hidden">Part </span>${i + 1}.</label> <input class="ws-line" id="l${i + 1}" type="text" autocomplete="off"></li>`).join('')}</ol>`, W.part1.text);

const part2 = section(W.part2.title, `<div class="ws-match">
  <ol class="ws-match__parts">${parts.map((p, i) => `<li><label class="ws-match__row"><input class="ws-line ws-line--short" type="text" maxlength="1" autocomplete="off"> <span><span class="visually-hidden">Letter for </span>${esc(shortName(p))}</span></label></li>`).join('')}</ol>
  <ul class="ws-match__jobs">${JOB_ORDER.map((id, i) => `<li><span class="ws-letter">${LETTERS[i]}</span> ${esc(W.jobs[id])}</li>`).join('')}</ul></div>`, W.part2.text);

const part3 = section(W.part3.title, `<table class="ws-table">
  <thead><tr><th scope="col">Part</th><th scope="col">Plant cell</th><th scope="col">Animal cell</th></tr></thead>
  <tbody>${parts.map((p, i) => `<tr><th scope="row">${esc(shortName(p))}</th>
    <td><input type="checkbox" class="ws-check" id="pl${i}"><label for="pl${i}" class="visually-hidden">${esc(shortName(p))} in a plant cell</label></td>
    <td><input type="checkbox" class="ws-check" id="an${i}"><label for="an${i}" class="visually-hidden">${esc(shortName(p))} in an animal cell</label></td></tr>`).join('')}</tbody></table>`, W.part3.text);

const part4 = section(W.part4.title, `<ol class="ws-think">${W.part4.questions.map((q, i) => `<li><label for="t${i}">${esc(q)}</label><textarea class="ws-lines" id="t${i}" rows="4"></textarea></li>`).join('')}</ol>`);

const key = `<section class="ws-key" id="ws-key" aria-labelledby="key-h" hidden>
  <h2 class="tl-h3 ws-key__h" id="key-h">${W.keyTitle}</h2><p class="ws-text">${W.keyNote}</p>
  <div class="ws-key__grid">
    <div><h3 class="tl-h4 ws-h">Part 1</h3><ol class="ws-key__list">${LABEL_ORDER.map(id => `<li>${esc(BY_ID[id].name)}</li>`).join('')}</ol></div>
    <div><h3 class="tl-h4 ws-h">Part 2</h3><ul class="ws-key__list ws-key__plain">${parts.map(p => `<li>${esc(shortName(p))}: ${letterOf(p.id)}</li>`).join('')}</ul></div>
    <div><h3 class="tl-h4 ws-h">Part 3</h3><ul class="ws-key__list ws-key__plain">${parts.map(p => `<li>${esc(shortName(p))}: ${p.animal === 'yes' ? 'both' : 'plant only'}</li>`).join('')}</ul></div>
  </div>
  <h3 class="tl-h4 ws-h">Part 4</h3><ol class="ws-key__list">${W.part4.answers.map(a => `<li>${esc(a)}</li>`).join('')}</ol>
</section>`;

document.getElementById('ws').innerHTML = `
  <div class="ws-top">
    <h1 class="tl-h2 ws-title">${W.title}</h1>
    <p class="ws-text">${W.intro}</p>
    <div class="ws-actions ws-screen">
      <button type="button" class="tl-btn tl-btn--primary" id="print">Print the worksheet</button>
      <a class="tl-btn tl-btn--secondary" href="index.html">Back to the 3D cell</a>
      <button type="button" class="tl-btn tl-btn--quiet" id="key-toggle" aria-expanded="false" aria-controls="ws-key">${W.showKey}</button>
    </div>
    <div class="ws-who">
      <label class="ws-who__field">Name <input class="ws-line" type="text" autocomplete="off"></label>
      <label class="ws-who__field">Date <input class="ws-line" type="text" autocomplete="off"></label>
    </div>
  </div>
  ${part1}${part2}${part3}${part4}${key}`;

document.getElementById('print').addEventListener('click', () => window.print());
// The key stays hidden, on screen and in print, until a teacher asks for it.
const keyBtn = document.getElementById('key-toggle');
keyBtn.addEventListener('click', () => {
  const k = document.getElementById('ws-key');
  k.hidden = !k.hidden;
  keyBtn.setAttribute('aria-expanded', String(!k.hidden));
  keyBtn.textContent = k.hidden ? W.showKey : W.hideKey;
  if (!k.hidden) k.scrollIntoView({ block: 'start' });
});
