/* ==========================================================
   MCQs Gala — Class 11 Computer Science
   Question data lives in data.js (QUESTION_BANK)
   ========================================================== */
(() => {
'use strict';

let bg = null; // 3D background controller (set once three.js loads)

/* ---------------- Data ---------------- */
const SUBJECT = QUESTION_BANK.computer;
const CHAPTERS = [
  { key: 'ch1', no: 1, ...SUBJECT.ch1 },
  { key: 'ch3', no: 3, ...SUBJECT.ch3 },
];
const ALL = []; // flat list of all questions
CHAPTERS.forEach(ch => ch.questions.forEach(q => {
  ALL.push({ id: `${ch.key}-${q.n}`, ch: ch.key, chNo: ch.no, topic: ch.topics[q.t], q: q.q, o: q.o, a: q.a });
}));
const BY_ID = Object.fromEntries(ALL.map(q => [q.id, q]));

// Scenario-based (stimulus) MCQs from scenarios.js: chapter -> topics -> scenarios -> 10 MCQs
const SCEN = [];          // every scenario, in order
const SCEN_BY_ID = {};
Object.entries(typeof SCENARIO_BANK === 'undefined' ? {} : SCENARIO_BANK).forEach(([chKey, topics]) => {
  const chNo = (CHAPTERS.find(c => c.key === chKey) || { no: '?' }).no;
  topics.forEach((t, ti) => t.scenarios.forEach((sc, si) => {
    const id = `${chKey}-t${ti}-s${si}`;
    const scen = { id, ch: chKey, chNo, topic: t.name, ti, si, title: sc.title, text: sc.text, code: sc.code || '' };
    // answer is always stored first; options are shuffled when the quiz starts
    scen.questions = sc.q.map((arr, qi) => ({ id: `${id}-q${qi}`, ch: chKey, chNo, topic: t.name, q: arr[0], o: arr.slice(1), a: 0, scen }));
    scen.questions.forEach(q => { BY_ID[q.id] = q; });
    SCEN.push(scen); SCEN_BY_ID[id] = scen;
  }));
});
const scenTopics = ch => [...new Set(SCEN.filter(x => x.ch === ch).map(x => x.topic))];

/* ---------------- Storage ---------------- */
const defaultState = () => ({
  name: '', sound: true,
  quizzes: 0, answered: 0, correct: 0, bestStreak: 0,
  mastered: {}, wrong: {}, bookmarks: {}, best: {}, scen: {}, scMode: 'practice', theme: 'black',
});
let S = defaultState();
// Privacy: nothing is ever written to the browser. Progress lives in memory for this visit only
// and is gone when the page is closed or refreshed.
const save = () => {};
try { localStorage.removeItem('mcqsgala.class11.v1'); } catch (e) { /* remove data left by older versions */ }

/* ---------------- Helpers ---------------- */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const mmss = sec => { sec = Math.max(0, Math.round(sec)); const m = Math.floor(sec / 60), s = sec % 60; return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`; };
const LETTERS = ['A', 'B', 'C', 'D'];

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2200);
}

let modalYes = null, modalNo = null;
function confirmBox(title, msg, yesText, onYes, noText = 'Cancel', onNo = null) {
  $('#modal-title').textContent = title; $('#modal-msg').textContent = msg;
  $('#modal-yes').textContent = yesText; $('#modal-no').textContent = noText;
  modalYes = onYes; modalNo = onNo; $('#modal').classList.add('open');
}
const closeModal = () => $('#modal').classList.remove('open');
$('#modal-yes').onclick = () => { closeModal(); modalYes && modalYes(); };
$('#modal-no').onclick = () => { closeModal(); modalNo && modalNo(); };
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

/* ---------------- Sound (Web Audio) ---------------- */
let actx = null;
function beep(type) {
  if (!S.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const notes = { ok: [660, 880], bad: [220, 160], click: [520], win: [523, 659, 784, 1047] }[type] || [440];
    notes.forEach((f, i) => {
      const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + i * 0.09;
      o.type = type === 'bad' ? 'sawtooth' : 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(type === 'bad' ? 0.05 : 0.09, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.25);
    });
  } catch (e) { /* audio not available */ }
}
const updateSoundBtn = () => { $('#sound-btn').textContent = S.sound ? '🔊' : '🔇'; };
$('#sound-btn').onclick = () => { S.sound = !S.sound; save(); updateSoundBtn(); toast(S.sound ? 'Sound on' : 'Sound off'); };
updateSoundBtn();

/* ---------------- Themes ---------------- */
const THEMES = [
  { id: 'gold', name: 'Royal Gold', sw: 'linear-gradient(135deg,#050505 50%,#ffd700 50%)' },
  { id: 'black', name: 'Pure Black (AMOLED)', sw: 'linear-gradient(135deg,#000 50%,#e6e6e6 50%)' },
  { id: 'midnight', name: 'Midnight Blue', sw: 'linear-gradient(135deg,#040915 50%,#38bdf8 50%)' },
  { id: 'emerald', name: 'Emerald Dark', sw: 'linear-gradient(135deg,#03100b 50%,#34d399 50%)' },
  { id: 'royal', name: 'Purple Night', sw: 'linear-gradient(135deg,#0a0514 50%,#c084fc 50%)' },
  { id: 'crimson', name: 'Crimson Dark', sw: 'linear-gradient(135deg,#0d0304 50%,#fb7185 50%)' },
  { id: 'light', name: 'Light Paper', sw: 'linear-gradient(135deg,#f6f1e4 50%,#a87400 50%)' },
];
const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function applyTheme(id) {
  if (!THEMES.some(t => t.id === id)) id = 'black';
  S.theme = id; save();
  document.documentElement.setAttribute('data-theme', id);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = cssVar('--bg');
  $$('#theme-menu .theme-opt').forEach(b => b.classList.toggle('active', b.dataset.id === id));
  if (bg && bg.recolor) bg.recolor();
}
const closeThemeMenu = () => { $('#theme-menu').classList.remove('open'); $('#theme-btn').setAttribute('aria-expanded', 'false'); };
$('#theme-menu').innerHTML = '<p>Choose theme</p>' + THEMES.map(t =>
  `<button class="theme-opt" data-id="${t.id}"><span class="sw" style="background:${t.sw}"></span>${t.name}<span class="tick">✓</span></button>`).join('');
$$('#theme-menu .theme-opt').forEach(b => b.onclick = () => {
  applyTheme(b.dataset.id); beep('click'); toast(`🎨 ${THEMES.find(t => t.id === b.dataset.id).name}`); closeThemeMenu();
});
$('#theme-btn').onclick = e => { e.stopPropagation(); const o = $('#theme-menu').classList.toggle('open'); $('#theme-btn').setAttribute('aria-expanded', String(o)); };
document.addEventListener('click', e => { if (!e.target.closest('.theme-wrap')) closeThemeMenu(); });

/* ---------------- Screens ---------------- */
let current = 'intro';
const history = [];
function show(name, { push = true } = {}) {
  if (name === current) return;
  const from = $(`#screen-${current}`), to = $(`#screen-${name}`);
  if (push && current !== 'quiz') history.push(current);
  from.classList.remove('active');
  to.classList.add('active');
  current = name;
  document.body.classList.toggle('in-quiz', name === 'quiz');
  window.scrollTo(0, 0);
  bg && bg.pulse();
}
function goBack() {
  const prev = history.pop() || 'home';
  show(prev, { push: false });
  if (prev === 'home') renderHome();
}
$$('[data-back]').forEach(b => b.onclick = goBack);
$('#brand-btn').onclick = () => {
  if (current === 'intro') return;
  if (current === 'quiz') return askQuit();
  history.length = 0; renderHome(); show('home', { push: false });
};

/* ---------------- 3D tilt for cards ---------------- */
function bindTilt(root = document) {
  if (matchMedia('(hover: none)').matches) return;
  root.querySelectorAll('.tilt').forEach(el => {
    if (el._tilt) return; el._tilt = true;
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      el.style.transform = `rotateX(${(0.5 - y) * 10}deg) rotateY(${(x - 0.5) * 12}deg) translateY(-4px)`;
      el.style.setProperty('--mx', `${x * 100}%`); el.style.setProperty('--my', `${y * 100}%`);
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });
}

/* ==========================================================
   INTRO
   ========================================================== */
const nameInput = $('#name-input');
if (S.name) nameInput.value = S.name;
$('#join-form').addEventListener('submit', e => {
  e.preventDefault();
  const n = nameInput.value.trim();
  if (!n) {
    $('#name-error').classList.add('show');
    $('#join-form').classList.remove('shake'); void $('#join-form').offsetWidth; $('#join-form').classList.add('shake');
    nameInput.focus(); return;
  }
  $('#name-error').classList.remove('show');
  S.name = n; save(); beep('click');
  renderHome(); history.length = 0; show('home', { push: false });
});
nameInput.addEventListener('input', () => $('#name-error').classList.remove('show'));
$('#change-name-btn').onclick = () => { show('intro', { push: false }); history.length = 0; setTimeout(() => nameInput.select(), 300); };

/* ==========================================================
   HOME
   ========================================================== */
function countUp(el, to, suffix = '') {
  const start = performance.now(), dur = 900;
  const step = now => {
    const p = Math.min(1, (now - start) / dur), v = Math.round(to * (1 - Math.pow(1 - p, 3)));
    el.textContent = v + suffix; if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function renderHome() {
  $('#hello-name').textContent = S.name || 'Student';
  countUp($('#st-tests'), S.quizzes);
  countUp($('#st-acc'), S.answered ? Math.round(S.correct / S.answered * 100) : 0, '%');
  countUp($('#st-mastered'), Object.keys(S.mastered).length);
  countUp($('#st-streak'), S.bestStreak);

  const grid = $('#chapter-grid');
  grid.innerHTML = CHAPTERS.map(ch => {
    const m = ch.questions.filter(q => S.mastered[`${ch.key}-${q.n}`]).length;
    const pct = Math.round(m / ch.questions.length * 100);
    const best = S.best[ch.key];
    return `
      <button class="ch-card glass tilt" data-pool="${ch.key}">
        <span class="ch-num">${String(ch.no).padStart(2, '0')}</span>
        <div class="ch-icon">${ch.icon}</div>
        <div>
          <p class="eyebrow">Chapter ${ch.no}</p>
          <h3>${esc(ch.title)}</h3>
          <p class="meta">${ch.questions.length} MCQs · ${ch.topics.length} topics${best != null ? ` · Best ${best}%` : ''}</p>
        </div>
        <div class="bar"><i style="width:0" data-w="${pct}"></i></div>
        <div class="row"><span>${m} / ${ch.questions.length} mastered</span><span class="go">Start →</span></div>
      </button>`;
  }).join('') + `
      <button class="ch-card glass tilt" data-pool="mixed">
        <span class="ch-num">∞</span>
        <div class="ch-icon">⚡</div>
        <div>
          <p class="eyebrow">Chapter 1 + 3</p>
          <h3>Mixed Challenge</h3>
          <p class="meta">${ALL.length} MCQs from both chapters, shuffled${S.best.mixed != null ? ` · Best ${S.best.mixed}%` : ''}</p>
        </div>
        <div class="bar"><i style="width:0" data-w="${Math.round(Object.keys(S.mastered).length / ALL.length * 100)}"></i></div>
        <div class="row"><span>Full syllabus revision</span><span class="go">Start →</span></div>
      </button>`;

  const wrongN = Object.keys(S.wrong).filter(id => BY_ID[id]).length;
  const bmN = Object.keys(S.bookmarks).filter(id => BY_ID[id]).length;
  $('#extra-grid').innerHTML = `
    <button class="ch-card mini glass tilt ${wrongN ? '' : 'disabled'}" data-pool="wrong">
      ${wrongN ? `<span class="badge-new">${wrongN}</span>` : ''}
      <div class="ch-icon">🎯</div>
      <h3>My Mistakes</h3>
      <p class="meta">${wrongN ? 'Practice only the MCQs you got wrong' : 'No mistakes yet — they will appear here'}</p>
    </button>
    <button class="ch-card mini glass tilt ${bmN ? '' : 'disabled'}" data-pool="bookmarks">
      ${bmN ? `<span class="badge-new">${bmN}</span>` : ''}
      <div class="ch-icon">⭐</div>
      <h3>Bookmarked</h3>
      <p class="meta">${bmN ? 'Your starred questions' : 'Tap ☆ during a quiz to save MCQs'}</p>
    </button>
    <button class="ch-card mini glass tilt" data-pool="quick">
      <div class="ch-icon">🚀</div>
      <h3>Quick 10</h3>
      <p class="meta">10 random MCQs, instant practice — one tap</p>
    </button>`;

  $('#scenario-grid').innerHTML = CHAPTERS.map(ch => {
    const list = SCEN.filter(x => x.ch === ch.key);
    const done = list.filter(x => S.scen[x.id] != null).length;
    return `
      <button class="ch-card glass tilt" data-scen-ch="${ch.key}">
        <span class="ch-num">S${ch.no}</span>
        <div class="ch-icon">📋</div>
        <div>
          <p class="eyebrow">Scenarios · Chapter ${ch.no}</p>
          <h3>${esc(ch.title)}</h3>
          <p class="meta">${scenTopics(ch.key).length} topics · ${list.length} scenarios · ${list.length * 10} MCQs</p>
        </div>
        <div class="bar"><i style="width:0" data-w="${list.length ? Math.round(done / list.length * 100) : 0}"></i></div>
        <div class="row"><span>${done} / ${list.length} scenarios done</span><span class="go">Open →</span></div>
      </button>`;
  }).join('') + `
      <button class="ch-card glass tilt board-card" data-board="1">
        <span class="ch-num">A</span>
        <div class="ch-icon">🎓</div>
        <div>
          <p class="eyebrow">Board-style paper</p>
          <h3>Mock Paper (Section A)</h3>
          <p class="meta">20 direct MCQs + 2 scenarios (10 stimulus MCQs) · 40 min${S.best.board != null ? ` · Best ${S.best.board}%` : ''}</p>
        </div>
        <div class="bar"><i style="width:0" data-w="${S.best.board || 0}"></i></div>
        <div class="row"><span>Mixed Chapter 1 + 3</span><span class="go">Start →</span></div>
      </button>`;
  $$('#scenario-grid [data-scen-ch]').forEach(b => b.onclick = () => { beep('click'); openScenTopics(b.dataset.scenCh); });
  $('#scenario-grid [data-board]').onclick = () => {
    beep('click');
    confirmBox('Start mock paper?', '30 MCQs in 40 minutes: 20 direct MCQs and 2 scenarios. Answers are shown at the end, like a real exam.', 'Start', startBoardPaper, 'Not now');
  };

  const homeEl = $('#screen-home');
  homeEl.querySelectorAll('.stats-row, .subject-banner, .chapter-grid').forEach(g => g.classList.add('stagger'));
  homeEl.querySelectorAll('.stagger > *').forEach((c, i) => c.style.animationDelay = `${i * 0.06}s`);
  setTimeout(() => homeEl.querySelectorAll('.bar i').forEach(i => i.style.width = i.dataset.w + '%'), 250);

  homeEl.querySelectorAll('[data-pool]').forEach(b => b.onclick = () => {
    if (b.classList.contains('disabled')) return toast(b.dataset.pool === 'wrong' ? 'No mistakes saved yet 👍' : 'No bookmarks yet — tap ☆ in a quiz');
    beep('click');
    if (b.dataset.pool === 'quick') {
      return startQuiz({ title: 'Quick 10', key: null, mode: 'practice', questions: shuffle(ALL).slice(0, 10), timeLimit: 0 });
    }
    openSetup(b.dataset.pool);
  });
  bindTilt(homeEl);
}

/* ==========================================================
   SCENARIOS
   ========================================================== */
let scCh = 'ch1', scTopic = '';
function openScenTopics(ch) {
  scCh = ch;
  const c = CHAPTERS.find(x => x.key === ch);
  $('#sct-eyebrow').textContent = `Scenario-Based MCQs · Chapter ${c.no}`;
  $('#sct-title').textContent = c.title;
  $('#sct-grid').innerHTML = scenTopics(ch).map((t, i) => {
    const list = SCEN.filter(x => x.ch === ch && x.topic === t);
    const done = list.filter(x => S.scen[x.id] != null);
    const avg = done.length ? Math.round(done.reduce((a, x) => a + S.scen[x.id], 0) / done.length) : null;
    return `<button class="topic-card glass tilt" data-t="${esc(t)}" style="animation-delay:${i * 0.04}s">
      <span class="tc-num">${String(i + 1).padStart(2, '0')}</span>
      <div class="tc-body"><h4>${esc(t)}</h4>
        <p class="meta">${list.length} scenarios · ${list.length * 10} MCQs${avg != null ? ` · Avg ${avg}%` : ''}</p>
        <div class="tc-dots">${list.map(x => `<i class="${S.scen[x.id] == null ? '' : S.scen[x.id] >= 70 ? 'ok' : 'mid'}"></i>`).join('')}</div>
      </div><span class="go">→</span></button>`;
  }).join('');
  $$('#sct-grid .topic-card').forEach(b => b.onclick = () => { beep('click'); openScenList(b.dataset.t); });
  bindTilt($('#sct-grid'));
  show('sctopics');
}

function openScenList(topic) {
  scTopic = topic;
  const c = CHAPTERS.find(x => x.key === scCh);
  $('#scl-eyebrow').textContent = `Chapter ${c.no} · Scenario-Based`;
  $('#scl-title').textContent = topic;
  renderScenList();
  show('sclist');
}
function renderScenList() {
  const list = SCEN.filter(x => x.ch === scCh && x.topic === scTopic);
  $$('#sc-mode-seg .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === S.scMode));
  $('#scl-grid').innerHTML = list.map((x, i) => {
    const best = S.scen[x.id];
    const badge = best == null ? '<span class="sc-badge">New</span>' : `<span class="sc-badge ${best >= 70 ? 'ok' : 'mid'}">${best}%</span>`;
    return `<button class="scen-card glass" data-id="${x.id}" style="animation-delay:${i * 0.04}s">
      <div class="sc-top"><span class="sc-no">Scenario ${i + 1}</span>${badge}</div>
      <h4>${esc(x.title)}</h4>
      <p>${esc(x.text.length > 150 ? x.text.slice(0, 147) + '…' : x.text)}</p>
      ${x.code ? '<span class="sc-code-tag">‹/› includes code</span>' : ''}
      <span class="go">10 MCQs →</span></button>`;
  }).join('');
  $$('#scl-grid .scen-card').forEach(b => b.onclick = () => { beep('click'); startScenario(b.dataset.id); });
}
$$('#sc-mode-seg .seg-btn').forEach(b => b.onclick = () => { S.scMode = b.dataset.mode; save(); beep('click'); renderScenList(); });
$('#sc-random-btn').onclick = () => {
  const list = SCEN.filter(x => x.ch === scCh && x.topic === scTopic);
  const fresh = list.filter(x => S.scen[x.id] == null);
  const pick = (fresh.length ? fresh : list)[Math.floor(Math.random() * (fresh.length || list.length))];
  startScenario(pick.id);
};
$('#sc-all-btn').onclick = () => {
  const list = SCEN.filter(x => x.ch === scCh && x.topic === scTopic);
  confirmBox('All scenarios of this topic?', `${list.length} scenarios · ${list.length * 10} MCQs in a row.`, 'Start', () => startQuiz({
    title: scTopic, key: null, mode: S.scMode, keepOrder: true,
    questions: list.flatMap(x => x.questions), timeLimit: S.scMode === 'test' ? list.length * 10 * 60 : 0,
  }), 'Cancel');
};

function startScenario(id) {
  const x = SCEN_BY_ID[id];
  startQuiz({
    title: `Scenario · Ch ${x.chNo}`, key: null, scenId: id, mode: S.scMode, keepOrder: true,
    questions: x.questions, timeLimit: S.scMode === 'test' ? 10 * 60 : 0,
  });
}

function startBoardPaper() {
  const pick = (arr, n) => shuffle(arr).slice(0, n);
  const direct = shuffle([...pick(ALL.filter(q => q.ch === 'ch1'), 10), ...pick(ALL.filter(q => q.ch === 'ch3'), 10)]);
  const stim = ['ch1', 'ch3'].flatMap(ch => {
    const sc = pick(SCEN.filter(x => x.ch === ch), 1)[0];
    return sc ? pick(sc.questions, 5).sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true })) : [];
  });
  startQuiz({ title: 'Mock Paper', key: 'board', mode: 'test', keepOrder: true, questions: [...direct, ...stim], timeLimit: 40 * 60 });
}

/* ==========================================================
   SETUP
   ========================================================== */
const setup = { poolKey: 'ch1', pool: [], mode: 'practice', count: '20', timer: '0', topics: new Set() };

function poolFor(key) {
  if (key === 'mixed') return ALL;
  if (key === 'wrong') return Object.values(BY_ID).filter(q => S.wrong[q.id]);
  if (key === 'bookmarks') return Object.values(BY_ID).filter(q => S.bookmarks[q.id]);
  return ALL.filter(q => q.ch === key);
}
const topicKey = q => `${q.ch}|${q.topic}`;

function openSetup(key) {
  setup.poolKey = key; setup.pool = poolFor(key);
  const ch = CHAPTERS.find(c => c.key === key);
  const titles = { mixed: ['Chapter 1 + 3', 'Mixed Challenge'], wrong: ['Smart Revision', 'My Mistakes'], bookmarks: ['Smart Revision', 'Bookmarked MCQs'] };
  const [eb, t] = ch ? [`Chapter ${ch.no}`, ch.title] : titles[key];
  $('#setup-eyebrow').textContent = eb; $('#setup-title').textContent = t;

  // topics
  const groups = {};
  setup.pool.forEach(q => { (groups[q.ch] = groups[q.ch] || {}); groups[q.ch][q.topic] = (groups[q.ch][q.topic] || 0) + 1; });
  setup.topics = new Set(setup.pool.map(topicKey));
  const multi = Object.keys(groups).length > 1;
  $('#topic-list').innerHTML = Object.entries(groups).map(([chk, tps]) => {
    const c = CHAPTERS.find(x => x.key === chk);
    return (multi ? `<p class="topic-group">Chapter ${c.no} · ${esc(c.title)}</p>` : '') +
      Object.entries(tps).map(([tp, n]) => `
        <button class="topic on" data-t="${esc(chk + '|' + tp)}">
          <span class="box">✓</span><span class="t-name">${esc(tp)}</span><span class="t-count">${n}</span>
        </button>`).join('');
  }).join('');
  $$('#topic-list .topic').forEach(b => b.onclick = () => {
    const k = b.dataset.t;
    setup.topics.has(k) ? setup.topics.delete(k) : setup.topics.add(k);
    b.classList.toggle('on'); updateSetupCount();
  });
  // smaller pools: default to All
  if (setup.pool.length <= 20) selectChip('#count-chips', 'count', 'all');
  updateSetupCount();
  show('setup');
}

function selectChip(groupSel, attr, val) {
  $$(`${groupSel} .chip`).forEach(c => c.classList.toggle('active', c.dataset[attr] === val));
  setup[attr] = val;
}
$$('#mode-seg .seg-btn').forEach(b => b.onclick = () => {
  $$('#mode-seg .seg-btn').forEach(x => x.classList.toggle('active', x === b)); setup.mode = b.dataset.mode; beep('click');
});
$$('#count-chips .chip').forEach(c => c.onclick = () => { selectChip('#count-chips', 'count', c.dataset.count); updateSetupCount(); });
$$('#timer-chips .chip').forEach(c => c.onclick = () => {
  selectChip('#timer-chips', 'timer', c.dataset.timer);
  $('#custom-timer').classList.toggle('hidden', c.dataset.timer !== 'custom');
  if (c.dataset.timer === 'custom') $('#custom-minutes').focus();
});
$('#topics-all').onclick = () => { setup.topics = new Set(setup.pool.map(topicKey)); $$('#topic-list .topic').forEach(b => b.classList.add('on')); updateSetupCount(); };
$('#topics-none').onclick = () => { setup.topics.clear(); $$('#topic-list .topic').forEach(b => b.classList.remove('on')); updateSetupCount(); };

const filteredPool = () => setup.pool.filter(q => setup.topics.has(topicKey(q)));
function playCount() {
  const n = filteredPool().length;
  return setup.count === 'all' ? n : Math.min(n, parseInt(setup.count, 10));
}
function updateSetupCount() {
  $('#pool-count').textContent = filteredPool().length;
  $('#play-count').textContent = playCount();
  $('#start-btn').disabled = playCount() === 0;
}

$('#start-btn').onclick = () => {
  const n = playCount();
  if (!n) return toast('Select at least one topic');
  let timeLimit = 0;
  if (setup.timer === 'custom') {
    const m = parseInt($('#custom-minutes').value, 10);
    if (!m || m < 1 || m > 180) { toast('Enter minutes between 1 and 180'); $('#custom-minutes').focus(); return; }
    timeLimit = m * 60;
  } else timeLimit = parseInt(setup.timer, 10) * n;

  const ch = CHAPTERS.find(c => c.key === setup.poolKey);
  startQuiz({
    title: ch ? `Chapter ${ch.no}` : $('#setup-title').textContent,
    key: ['ch1', 'ch3', 'mixed'].includes(setup.poolKey) ? setup.poolKey : null,
    mode: setup.mode,
    questions: shuffle(filteredPool()).slice(0, n),
    timeLimit,
  });
};

/* ==========================================================
   QUIZ
   ========================================================== */
let Q = null; // current quiz session
let tick = null;

function startQuiz({ title, key, mode, questions, timeLimit, scenId = null, keepOrder = false }) {
  // shuffle options for every question, keep track of the correct one
  const items = questions.map(src => {
    const order = shuffle([0, 1, 2, 3]);
    return { ...src, opts: order.map(i => src.o[i]), ans: order.indexOf(src.a) };
  });
  Q = { title, key, mode, items, answers: Array(items.length).fill(null), idx: 0, timeLimit, start: Date.now(), elapsed: 0, streak: 0, best: 0, done: false,
        scenId, lastScen: null, config: { title, key, mode, timeLimit, scenId, keepOrder, ids: questions.map(q => q.id) } };
  $('#q-tag').textContent = title;
  $('#q-mode').textContent = mode === 'practice' ? '📖 Practice' : '⏱️ Test';
  $('#q-streak').classList.add('hidden');
  $('#q-timer').classList.remove('warn');
  clearInterval(tick); tick = setInterval(updateTimer, 250); updateTimer();
  show('quiz');
  renderQuestion(1);
}

function updateTimer() {
  if (!Q || Q.done) return;
  Q.elapsed = (Date.now() - Q.start) / 1000;
  const el = $('#q-timer');
  if (Q.timeLimit) {
    const left = Q.timeLimit - Q.elapsed;
    el.textContent = mmss(left);
    el.classList.toggle('warn', left <= 30);
    if (left <= 0) { el.textContent = '00:00'; toast("⏰ Time's up!"); finishQuiz(); }
  } else el.textContent = mmss(Q.elapsed);
}

function renderQuestion(dir = 1) {
  const it = Q.items[Q.idx], chosen = Q.answers[Q.idx];
  const card = $('#q-card');
  card.classList.remove('enter', 'enter-back'); void card.offsetWidth; card.classList.add(dir >= 0 ? 'enter' : 'enter-back');

  $('#q-counter').textContent = `Question ${Q.idx + 1} / ${Q.items.length}`;
  $('#q-topic').textContent = `Ch ${it.chNo} · ${it.topic}`;
  renderStimulus(it.scen || null);
  $('#q-progress').style.width = `${(Q.answers.filter(a => a !== null).length / Q.items.length) * 100}%`;
  $('#q-text').innerHTML = fmt(it.q);
  $('#bookmark-btn').classList.toggle('on', !!S.bookmarks[it.id]);
  $('#bookmark-btn').textContent = S.bookmarks[it.id] ? '★' : '☆';

  const locked = Q.mode === 'practice' && chosen !== null;
  $('#options').innerHTML = it.opts.map((o, i) => {
    let cls = '', mark = '';
    if (locked) {
      if (i === it.ans) { cls = 'correct'; mark = '✓'; }
      else if (i === chosen) { cls = 'wrong'; mark = '✕'; }
      else cls = 'dim';
    } else if (chosen === i) cls = 'chosen';
    return `<button class="opt ${cls}" data-i="${i}" ${locked ? 'disabled' : ''}>
      <span class="key">${LETTERS[i]}</span><span>${fmt(o)}</span><span class="mark">${mark}</span></button>`;
  }).join('');
  $$('#options .opt').forEach(b => b.onclick = () => choose(+b.dataset.i));

  const fb = $('#feedback');
  if (locked) showFeedback(chosen === it.ans, it); else fb.classList.add('hidden');

  $('#prev-btn').disabled = Q.idx === 0;
  const last = Q.idx === Q.items.length - 1;
  $('#next-btn').innerHTML = last ? 'Finish ✓' : 'Next →';
}

function renderStimulus(sc) {
  const box = $('#stimulus');
  if (!sc) { box.classList.add('hidden'); Q.lastScen = null; return; }
  box.classList.remove('hidden');
  if (Q.lastScen === sc.id) return; // same scenario: keep the reader's open/closed choice
  Q.lastScen = sc.id;
  $('#stim-title').textContent = sc.title;
  $('#stim-text').textContent = sc.text;
  const code = $('#stim-code');
  code.textContent = sc.code || '';
  code.classList.toggle('hidden', !sc.code);
  box.classList.remove('collapsed'); $('#stim-toggle').setAttribute('aria-expanded', 'true');
  box.classList.remove('flash'); void box.offsetWidth; box.classList.add('flash');
}
$('#stim-toggle').onclick = () => {
  const c = $('#stimulus').classList.toggle('collapsed');
  $('#stim-toggle').setAttribute('aria-expanded', String(!c));
};

function showFeedback(ok, it) {
  const fb = $('#feedback');
  fb.className = `feedback ${ok ? 'ok' : 'bad'}`;
  fb.innerHTML = ok
    ? `<b>✓ Correct!</b> ${Q.streak >= 3 ? `You're on a ${Q.streak}-answer streak 🔥` : 'Well done.'}`
    : `<b>✕ Not quite.</b> Correct answer: <b>${LETTERS[it.ans]}) ${fmt(it.opts[it.ans])}</b>`;
}

function choose(i) {
  const it = Q.items[Q.idx];
  if (Q.mode === 'practice') {
    if (Q.answers[Q.idx] !== null) return;
    Q.answers[Q.idx] = i;
    const ok = i === it.ans;
    if (ok) { Q.streak++; Q.best = Math.max(Q.best, Q.streak); beep('ok'); } else { Q.streak = 0; beep('bad'); if (navigator.vibrate) navigator.vibrate(60); }
    updateStreak();
    renderOptionsAfterAnswer(i);
  } else {
    Q.answers[Q.idx] = i; beep('click');
    $$('#options .opt').forEach((b, k) => b.classList.toggle('chosen', k === i));
    $('#q-progress').style.width = `${(Q.answers.filter(a => a !== null).length / Q.items.length) * 100}%`;
    // auto-advance in test mode
    clearTimeout(choose._t);
    if (Q.idx < Q.items.length - 1) choose._t = setTimeout(() => { if (current === 'quiz' && !Q.done) go(1); }, 380);
  }
}

function renderOptionsAfterAnswer(chosen) {
  const it = Q.items[Q.idx];
  $$('#options .opt').forEach((b, k) => {
    b.disabled = true; b.classList.remove('chosen');
    const mark = b.querySelector('.mark');
    if (k === it.ans) { b.classList.add('correct'); mark.textContent = '✓'; }
    else if (k === chosen) { b.classList.add('wrong'); mark.textContent = '✕'; }
    else b.classList.add('dim');
  });
  showFeedback(chosen === it.ans, it);
  $('#q-progress').style.width = `${(Q.answers.filter(a => a !== null).length / Q.items.length) * 100}%`;
}

function updateStreak() {
  const el = $('#q-streak');
  if (Q.streak >= 2) { el.textContent = `🔥 ${Q.streak}`; el.classList.remove('hidden'); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; }
  else el.classList.add('hidden');
}

function go(d) {
  const n = Q.idx + d;
  if (n < 0) return;
  if (n >= Q.items.length) return askFinish();
  Q.idx = n; renderQuestion(d);
}
$('#next-btn').onclick = () => go(1);
$('#prev-btn').onclick = () => go(-1);

function askFinish() {
  const left = Q.answers.filter(a => a === null).length;
  if (left) confirmBox('Submit quiz?', `You have ${left} unanswered question${left > 1 ? 's' : ''}. They will be counted as skipped.`, 'Submit', finishQuiz, 'Keep going');
  else finishQuiz();
}
$('#submit-btn').onclick = () => { closePalette(); askFinish(); };

function askQuit() {
  confirmBox('Quit this quiz?', 'Your progress in this quiz will be lost.', 'Quit', () => {
    clearInterval(tick); Q.done = true; renderHome(); history.length = 0; show('home', { push: false });
  }, 'Stay');
}
$('#quit-btn').onclick = askQuit;

$('#bookmark-btn').onclick = () => {
  const id = Q.items[Q.idx].id;
  if (S.bookmarks[id]) { delete S.bookmarks[id]; toast('Bookmark removed'); } else { S.bookmarks[id] = 1; toast('⭐ Bookmarked'); }
  save();
  const on = !!S.bookmarks[id];
  const b = $('#bookmark-btn'); b.classList.toggle('on', on); b.textContent = on ? '★' : '☆';
};

/* palette */
function openPalette() {
  $('#palette-grid').innerHTML = Q.items.map((it, i) => {
    const a = Q.answers[i]; let cls = '';
    if (a !== null) cls = Q.mode === 'practice' ? (a === it.ans ? 'ok' : 'bad') : 'ans';
    return `<button class="pal ${cls} ${i === Q.idx ? 'cur' : ''} ${S.bookmarks[it.id] ? 'bm' : ''}" data-i="${i}">${i + 1}</button>`;
  }).join('');
  $$('#palette-grid .pal').forEach(b => b.onclick = () => { const i = +b.dataset.i; const d = i >= Q.idx ? 1 : -1; Q.idx = i; closePalette(); renderQuestion(d); });
  $('#palette').classList.add('open');
}
const closePalette = () => $('#palette').classList.remove('open');
$('#palette-btn').onclick = openPalette;
$('#palette-close').onclick = closePalette;
$('#palette').addEventListener('click', e => { if (e.target.id === 'palette') closePalette(); });

/* keyboard */
document.addEventListener('keydown', e => {
  if ($('#modal').classList.contains('open')) {
    if (e.key === 'Escape') closeModal();
    if (e.key === 'Enter') { e.preventDefault(); $('#modal-yes').click(); }
    return;
  }
  if (current !== 'quiz' || !Q || Q.done || e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  const map = { '1': 0, '2': 1, '3': 2, '4': 3, a: 0, b: -1, c: 2, d: 3 };
  if (['1', '2', '3', '4', 'a', 'c', 'd'].includes(k)) { const btn = $$('#options .opt')[map[k]]; if (btn && !btn.disabled) btn.click(); }
  else if (k === 'b') $('#bookmark-btn').click();
  else if (k === 'enter' || k === 'arrowright') { e.preventDefault(); go(1); }
  else if (k === 'arrowleft') go(-1);
  else if (k === 'escape') $('#palette').classList.contains('open') ? closePalette() : askQuit();
});

/* ==========================================================
   RESULT
   ========================================================== */
function finishQuiz() {
  if (!Q || Q.done) return;
  Q.done = true; clearInterval(tick); clearTimeout(choose._t);
  Q.elapsed = Math.min(Q.timeLimit || Infinity, (Date.now() - Q.start) / 1000);

  let correct = 0, wrong = 0, skipped = 0, streak = 0, best = 0;
  Q.items.forEach((it, i) => {
    const a = Q.answers[i];
    if (a === null) { skipped++; streak = 0; return; }
    if (a === it.ans) { correct++; streak++; best = Math.max(best, streak); S.mastered[it.id] = 1; delete S.wrong[it.id]; }
    else { wrong++; streak = 0; S.wrong[it.id] = 1; }
  });
  Q.best = Math.max(Q.best, best);
  const total = Q.items.length, pct = Math.round(correct / total * 100);
  Q.stats = { correct, wrong, skipped, total, pct };

  S.quizzes++; S.answered += correct + wrong; S.correct += correct; S.bestStreak = Math.max(S.bestStreak, Q.best);
  if (Q.key) S.best[Q.key] = Math.max(S.best[Q.key] || 0, pct);
  if (Q.scenId) S.scen[Q.scenId] = Math.max(S.scen[Q.scenId] || 0, pct);
  save();
  const nxt = Q.scenId ? nextScenario(Q.scenId) : null;
  $('#next-scen-btn').classList.toggle('hidden', !nxt);
  $('#next-scen-btn').onclick = () => nxt && startScenario(nxt.id);

  const msgs = [[90, 'Outstanding! 🏆'], [75, 'Excellent work! 🌟'], [60, 'Good job! 👍'], [40, 'Keep practicing 💪'], [0, "Don't give up! 📚"]];
  $('#r-msg').textContent = msgs.find(([m]) => pct >= m)[1];
  $('#r-title').textContent = `${Q.title} · ${Q.mode === 'practice' ? 'Practice' : 'Test'}`;
  $('#r-name').textContent = S.name ? `${S.name}, here is your result` : '';
  $('#r-score').textContent = `${correct} / ${total}`;
  $('#r-correct').textContent = correct; $('#r-wrong').textContent = wrong; $('#r-skipped').textContent = skipped;
  $('#r-time').textContent = mmss(Q.elapsed); $('#r-streak').textContent = Q.best;
  $('#retry-wrong-btn').classList.toggle('hidden', wrong + skipped === 0);

  const ring = $('#r-ring'); const C = 2 * Math.PI * 68;
  ring.style.transition = 'none'; ring.style.strokeDashoffset = C; void ring.getBoundingClientRect();
  ring.style.transition = ''; setTimeout(() => { ring.style.strokeDashoffset = C * (1 - pct / 100); }, 200);
  countUp($('#r-percent'), pct, '%');

  // topic breakdown
  const tb = {};
  Q.items.forEach((it, i) => { const k = `Ch ${it.chNo} · ${it.topic}`; tb[k] = tb[k] || { c: 0, n: 0 }; tb[k].n++; if (Q.answers[i] === it.ans) tb[k].c++; });
  $('#topic-breakdown').innerHTML = Object.entries(tb).sort((a, b) => a[1].c / a[1].n - b[1].c / b[1].n).map(([k, v]) => {
    const p = Math.round(v.c / v.n * 100), col = p >= 75 ? 'var(--ok)' : p >= 50 ? 'var(--gold)' : 'var(--bad)';
    return `<div class="bd-row"><span>${esc(k)}</span><span class="bd-score">${v.c}/${v.n} · ${p}%</span>
      <div class="bd-bar"><i data-w="${p}" style="background:${col}"></i></div></div>`;
  }).join('');
  setTimeout(() => $$('#topic-breakdown i').forEach(i => i.style.width = i.dataset.w + '%'), 300);

  selectReviewFilter('all');
  show('result', { push: false });
  if (pct >= 70) { beep('win'); confetti(); }
}

function selectReviewFilter(f) {
  $$('#review-filter .chip').forEach(c => c.classList.toggle('active', c.dataset.f === f));
  const rows = Q.items.map((it, i) => {
    const a = Q.answers[i], st = a === null ? 'skipped' : a === it.ans ? 'correct' : 'wrong';
    if (f !== 'all' && f !== st) return '';
    const yours = a === null ? '<span class="muted">Not answered</span>' : `<span class="${st === 'correct' ? 'y-ok' : 'y-bad'}">${LETTERS[a]}) ${fmt(it.opts[a])}</span>`;
    return `<div class="rv ${st === 'correct' ? 'ok' : st === 'wrong' ? 'bad' : ''}">
      <p class="rv-q"><small>Q${i + 1}.</small>${fmt(it.q)}</p>
      <div class="rv-a"><span>Your answer: ${yours}</span>${st !== 'correct' ? `<span>Correct: <span class="y-ok">${LETTERS[it.ans]}) ${fmt(it.opts[it.ans])}</span></span>` : ''}</div>
      <p class="rv-topic">Chapter ${it.chNo} · ${esc(it.topic)}${it.scen ? ` · 📋 ${esc(it.scen.title)}` : ''}</p></div>`;
  }).join('');
  $('#review-list').innerHTML = rows || '<p class="empty">Nothing to show here 🎉</p>';
}
$$('#review-filter .chip').forEach(c => c.onclick = () => selectReviewFilter(c.dataset.f));

$('#retry-wrong-btn').onclick = () => {
  const qs = Q.items.filter((it, i) => Q.answers[i] !== it.ans).map(it => BY_ID[it.id]);
  const grouped = qs.some(q => q.scen);
  startQuiz({ title: 'Retry Mistakes', key: null, mode: Q.mode, keepOrder: grouped, questions: grouped ? qs : shuffle(qs), timeLimit: 0 });
};
function nextScenario(id) {
  const x = SCEN_BY_ID[id];
  const list = SCEN.filter(y => y.ch === x.ch && y.topic === x.topic);
  return list[list.indexOf(x) + 1] || null;
}
$('#retake-btn').onclick = () => {
  const c = Q.config, qs = c.ids.map(id => BY_ID[id]);
  if (c.key === 'board') return startBoardPaper();
  startQuiz({ title: c.title, key: c.key, mode: c.mode, scenId: c.scenId, keepOrder: c.keepOrder, questions: c.keepOrder ? qs : shuffle(qs), timeLimit: c.timeLimit });
};
$('#home-btn').onclick = () => { renderHome(); history.length = 0; show('home', { push: false }); };

/* PDF */
$('#pdf-btn').onclick = () => {
  if (!window.jspdf) return toast('PDF library is still loading — check your internet');
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const clean = s => String(s).replace(/`/g, '').replace(/·/g, '.').replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/≠/g, '!=').replace(/×/g, 'x').replace(/[^\x00-\xFF]/g, '?');
  const W = 210, M = 16; let y = 0;
  const header = () => {
    doc.setFillColor(10, 10, 10); doc.rect(0, 0, W, 30, 'F');
    doc.setTextColor(255, 215, 0); doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.text('MCQs GALA', M, 16);
    doc.setFontSize(9); doc.setTextColor(200, 200, 200); doc.setFont('helvetica', 'normal');
    doc.text('Class 11 - Computer Science - Result Report', M, 23);
    doc.text(new Date().toLocaleString(), W - M, 23, { align: 'right' });
    y = 40;
  };
  const need = h => { if (y + h > 282) { doc.addPage(); header(); } };
  header();
  const st = Q.stats;
  doc.setTextColor(20, 20, 20); doc.setFont('helvetica', 'bold'); doc.setFontSize(13);
  doc.text(clean(`${S.name || 'Student'}  |  ${Q.title} (${Q.mode === 'practice' ? 'Practice' : 'Test'})`), M, y); y += 8;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(11);
  doc.text(`Score: ${st.correct}/${st.total} (${st.pct}%)    Wrong: ${st.wrong}    Skipped: ${st.skipped}    Time: ${mmss(Q.elapsed)}`, M, y); y += 10;
  doc.setDrawColor(184, 134, 11); doc.line(M, y - 4, W - M, y - 4);

  Q.items.forEach((it, i) => {
    const a = Q.answers[i], ok = a === it.ans;
    const qLines = doc.splitTextToSize(clean(`Q${i + 1}. ${it.q}`), W - 2 * M);
    const yourL = doc.splitTextToSize(clean(`Your answer: ${a === null ? 'Not answered' : LETTERS[a] + ') ' + it.opts[a]}`), W - 2 * M - 4);
    const corL = ok ? [] : doc.splitTextToSize(clean(`Correct: ${LETTERS[it.ans]}) ${it.opts[it.ans]}`), W - 2 * M - 4);
    need(qLines.length * 5 + yourL.length * 5 + corL.length * 5 + 6);
    doc.setFont('helvetica', 'bold'); doc.setTextColor(20, 20, 20); doc.setFontSize(10.5);
    doc.text(qLines, M, y); y += qLines.length * 5;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(ok ? 0 : 190, ok ? 140 : 30, ok ? 70 : 40); doc.text(yourL, M + 4, y); y += yourL.length * 5;
    if (corL.length) { doc.setTextColor(0, 140, 70); doc.text(corL, M + 4, y); y += corL.length * 5; }
    y += 4;
  });
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) { doc.setPage(p); doc.setFontSize(8); doc.setTextColor(140); doc.text(`Designed by Syed Qammar Ali  -  Page ${p}/${pages}`, W / 2, 292, { align: 'center' }); }
  doc.save(clean(`MCQs_Gala_${(S.name || 'Result').replace(/\s+/g, '_')}_${Q.title.replace(/\s+/g, '_')}.pdf`));
  toast('📄 PDF downloaded');
};

/* ---------------- Confetti ---------------- */
function confetti() {
  const cv = $('#confetti'), ctx = cv.getContext('2d');
  cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio; ctx.scale(devicePixelRatio, devicePixelRatio);
  const cols = ['#ffd700', '#fff1a8', '#b8860b', '#ffffff', '#2ee59d'];
  const ps = Array.from({ length: 160 }, () => ({
    x: innerWidth / 2 + (Math.random() - .5) * 120, y: innerHeight * .35, vx: (Math.random() - .5) * 14, vy: -Math.random() * 14 - 4,
    s: Math.random() * 7 + 4, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: cols[Math.random() * cols.length | 0],
  }));
  const t0 = performance.now();
  (function frame(t) {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ps.forEach(p => { p.vy += .35; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); });
    if (t - t0 < 3500) requestAnimationFrame(frame); else ctx.clearRect(0, 0, innerWidth, innerHeight);
  })(t0);
}

/* ==========================================================
   3D BACKGROUND (Three.js)
   ========================================================== */
function initBG() {
  if (bg || !window.THREE) return;
  bg = createBG();
}
function createBG() {
  const canvas = $('#bg3d');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { return null; }
  const small = innerWidth < 700;
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
  renderer.setSize(innerWidth, innerHeight);
  const scene = new THREE.Scene();
  const C = () => ({ acc: new THREE.Color(cssVar('--three-acc') || '#ffd700'), metal: new THREE.Color(cssVar('--three-metal') || '#d4a017'), bg: new THREE.Color(cssVar('--three-bg') || '#050505') });
  scene.fog = new THREE.FogExp2(C().bg, 0.035);
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 100);
  camera.position.z = 14;

  scene.add(new THREE.AmbientLight(0xffffff, 0.35));
  const key = new THREE.PointLight(C().acc, 2.2, 60); key.position.set(6, 6, 10); scene.add(key);
  const rim = new THREE.PointLight(C().metal, 1.6, 60); rim.position.set(-8, -4, 6); scene.add(rim);

  // particle star-field
  const N = small ? 700 : 1500, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - .5) * 60; pos[i * 3 + 1] = (Math.random() - .5) * 40; pos[i * 3 + 2] = (Math.random() - .5) * 40 - 5; }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(pg, new THREE.PointsMaterial({ color: C().acc, size: 0.07, transparent: true, opacity: 0.75 }));
  scene.add(points);

  // floating golden shapes
  const gold = new THREE.MeshStandardMaterial({ color: C().metal, metalness: 0.9, roughness: 0.28, emissive: C().metal.clone().multiplyScalar(0.12) });
  const wire = new THREE.MeshBasicMaterial({ color: C().acc, wireframe: true, transparent: true, opacity: 0.22 });
  const geos = [
    new THREE.IcosahedronGeometry(1.4, 0), new THREE.TorusGeometry(1.1, 0.35, 16, 48), new THREE.OctahedronGeometry(1.2, 0),
    new THREE.TorusKnotGeometry(0.9, 0.28, 90, 12), new THREE.DodecahedronGeometry(1.1, 0), new THREE.BoxGeometry(1.4, 1.4, 1.4),
  ];
  const shapes = [];
  const spots = [[-9, 4.5, -4], [9, -3.5, -3], [-7, -5, -6], [8, 5, -7], [0, -7, -9], [-2, 7, -10], [12, 0, -10], [-12, 0, -8]];
  spots.forEach((p, i) => {
    const g = geos[i % geos.length];
    const m = new THREE.Mesh(g, i % 3 === 2 ? wire : gold);
    m.position.set(...p); const s = 0.6 + Math.random() * 0.6; m.scale.setScalar(s);
    m.userData = { base: new THREE.Vector3(...p), rx: (Math.random() - .5) * .01, ry: (Math.random() - .5) * .012, ph: Math.random() * 6 };
    scene.add(m); shapes.push(m);
    if (m.material === gold) { const w = new THREE.Mesh(g, wire); w.scale.setScalar(1.18); m.add(w); }
  });

  // big wireframe globe behind everything
  const globe = new THREE.Mesh(new THREE.IcosahedronGeometry(9, 2), new THREE.MeshBasicMaterial({ color: C().acc, wireframe: true, transparent: true, opacity: 0.045 }));
  globe.position.set(0, 0, -16); scene.add(globe);

  let mx = 0, my = 0, tx = 0, ty = 0, boost = 0, scrollY = 0;
  addEventListener('pointermove', e => { tx = (e.clientX / innerWidth - .5) * 2; ty = (e.clientY / innerHeight - .5) * 2; });
  addEventListener('deviceorientation', e => { if (e.gamma != null) { tx = Math.max(-1, Math.min(1, e.gamma / 30)); ty = Math.max(-1, Math.min(1, (e.beta - 45) / 30)); } });
  addEventListener('scroll', () => { scrollY = window.scrollY; }, { passive: true });
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let running = true;
  document.addEventListener('visibilitychange', () => { running = !document.hidden; if (running) requestAnimationFrame(loop); });
  const clock = new THREE.Clock();
  function loop() {
    if (!running) return;
    const t = clock.getElapsedTime();
    mx += (tx - mx) * 0.04; my += (ty - my) * 0.04; boost *= 0.94;
    camera.position.x = mx * 1.6; camera.position.y = -my * 1.1 - scrollY * 0.004;
    camera.lookAt(0, -scrollY * 0.004, 0);
    points.rotation.y = t * 0.012 + boost * 0.4; points.rotation.x = t * 0.006;
    globe.rotation.y = t * 0.04; globe.rotation.x = t * 0.02;
    shapes.forEach((m, i) => {
      const u = m.userData;
      m.rotation.x += u.rx * (1 + boost * 8); m.rotation.y += u.ry * (1 + boost * 8);
      m.position.y = u.base.y + Math.sin(t * 0.6 + u.ph) * 0.6;
      m.position.x = u.base.x + Math.cos(t * 0.4 + u.ph) * 0.3;
    });
    key.position.x = 6 + Math.sin(t * .5) * 4;
    renderer.render(scene, camera);
    if (!reduce) requestAnimationFrame(loop);
  }
  const api = {
    pulse: () => { boost = 1; },
    recolor: () => {
      const c = C(); scene.fog.color.copy(c.bg); points.material.color.copy(c.acc); wire.color.copy(c.acc); globe.material.color.copy(c.acc);
      gold.color.copy(c.metal); gold.emissive.copy(c.metal).multiplyScalar(0.12); key.color.copy(c.acc); rim.color.copy(c.metal);
      const light = document.documentElement.dataset.theme === 'light';
      points.material.opacity = light ? 0.55 : 0.75; globe.material.opacity = light ? 0.09 : 0.045; wire.opacity = light ? 0.35 : 0.22;
    },
  };
  api.recolor();
  loop();
  return api;
}
window.__initBG = initBG;
initBG(); // in case three.js already loaded

/* ---------------- Boot ---------------- */
applyTheme(S.theme || 'black');
bindTilt();
if (S.name) {
  // returning student: go straight to the dashboard
  renderHome(); current = 'intro'; show('home', { push: false });
}
document.documentElement.classList.remove('returning');
})();
