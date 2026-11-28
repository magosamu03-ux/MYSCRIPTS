'use strict';
/* MY SCRIPTS — nucleo: stato, tema, schermate sovrapposte, suoni, impostazioni */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const KEY = 'my-scripts-v1';
const ACT = {}, INP = {}, CHG = {}, FORM = {}, VIEW = {}, LEAVE = {};
const V = { tab: 'scrivi', last: null };

function defaults() {
  return {
    v: 1,
    settings: { dark: true, hue: 225, sound: true, vol: 80, fsize: 14, it: true, en: true, shotLang: 'all', dots: true, paper: 'A4', lastBackup: null },
    cur: null, projects: [],
    shots: DEF_SHOTS.map(a => ({ id: uid(), g: a[0], a: a[1], n: a[2], d: a[3] })),
    trans: DEF_TRANS.slice(), times: DEF_TIMES.slice(), intro: DEF_INTRO.slice(),
    auto: { on: {}, tab: Object.assign({}, DEF_TAB), custom: [{ id: uid(), on: true, t: 'shot', trig: 'M', opts: ['M.S.', 'M.C.U.'] }] },
    recent: []
  };
}
function load() {
  const d = defaults();
  try {
    const r = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (r) {
      Object.assign(d, r); d.settings = Object.assign(defaults().settings, r.settings || {});
      d.auto = Object.assign(defaults().auto, r.auto || {}); d.auto.tab = Object.assign({}, DEF_TAB, (r.auto || {}).tab || {});
    }
  } catch (e) { }
  if (!d.projects.length) { const p = newProject('Il mio primo copione'); d.projects.push(p); d.cur = p.id; }
  if (!d.projects.some(p => p.id === d.cur)) d.cur = d.projects[0].id;
  return d;
}
let S = load(), saveT = null, warned = false;
function save() { clearTimeout(saveT); saveT = setTimeout(saveNow, 350); }
function saveNow() {
  clearTimeout(saveT);
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { if (!warned) { warned = true; toast('Memoria piena: esporta un backup e libera spazio'); } }
}
const P = () => S.projects.find(p => p.id === S.cur) || S.projects[0];
const on = id => S.auto.on[id] !== false;
const touch = p => { p = p || P(); p.upd = Date.now(); save(); };
const OPTS = p => Object.assign(projOpts(p), { contd: S.auto.contd || "(CONT'D)", moreText: S.auto.more || '(MORE)', cdOn: on('contd'), more: on('more'), numer: on('numer') && (p.o || {}).numer !== false, lnum: on('lnum') && (p.o || {}).lnum !== false });

/* ---------- Tema ---------- */
function applyTheme() {
  const s = S.settings, d = s.dark, h = s.hue, b = document.body;
  b.classList.toggle('l', !d); b.classList.toggle('caps', on('caps'));
  const st = b.style;
  st.setProperty('--a', 'hsl(' + h + ',85%,' + (d ? 60 : 46) + '%)');
  st.setProperty('--ga', 'hsla(' + h + ',85%,60%,' + (d ? .45 : .4) + ')');
  const l = d ? 'hsl(' + h + ',80%,78%)' : 'hsl(' + h + ',75%,22%)';
  st.setProperty('--lb', l); st.setProperty('--nv', d ? l : '#0d121b');
  st.setProperty('--fs', s.fsize + 'px');
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = d ? '#0d121b' : '#e8edf4';
}

/* ---------- Suoni: colpi di legno secchi (generati dal telefono) ---------- */
let AC = null;
function actx() { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); return AC; }
function thock(o) {
  try {
    const a = actx(), t = a.currentTime + (o.t0 || 0), v = S.settings.vol / 100;
    const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.cut || 1500; lp.Q.value = .4;
    const mg = a.createGain(); mg.gain.value = Math.min(1, v * 1.15); lp.connect(mg); mg.connect(a.destination);
    const osc = a.createOscillator(), g = a.createGain(); osc.type = 'sine';
    osc.frequency.setValueAtTime(o.f0, t); osc.frequency.exponentialRampToValueAtTime(Math.max(30, o.f1), t + o.d * .8);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.g, t + (o.att || .003)); g.gain.exponentialRampToValueAtTime(.0001, t + o.d);
    osc.connect(g); g.connect(lp); osc.start(t); osc.stop(t + o.d + .03);
    const o2 = a.createOscillator(), g2 = a.createGain(); o2.type = 'sine';
    o2.frequency.setValueAtTime(o.f0 * 2, t); o2.frequency.exponentialRampToValueAtTime(Math.max(40, o.f1 * 2), t + o.d * .6);
    g2.gain.setValueAtTime(0, t); g2.gain.linearRampToValueAtTime(o.g * .45, t + .003); g2.gain.exponentialRampToValueAtTime(.0001, t + o.d * .55);
    o2.connect(g2); g2.connect(lp); o2.start(t); o2.stop(t + o.d + .03);
    if (o.n) {
      const nd = Math.floor(a.sampleRate * .03), b = a.createBuffer(1, nd, a.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < nd; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / nd, 3);
      const sr = a.createBufferSource(), nf = a.createBiquadFilter(), ng = a.createGain();
      sr.buffer = b; nf.type = 'lowpass'; nf.frequency.value = o.nf || 800; ng.gain.value = o.n; sr.connect(nf); nf.connect(ng); ng.connect(lp); sr.start(t);
    }
  } catch (e) { }
}
const T1 = () => thock({ f0: 190, f1: 70, d: .085, g: .9, n: .5, nf: 700, cut: 1400 });
const T4 = () => thock({ f0: 175, f1: 75, d: .075, g: .95, att: .006, cut: 1000 });
const T7 = () => { thock({ f0: 185, f1: 70, d: .08, g: .9, n: .5, nf: 700, cut: 1300 }); thock({ f0: 150, f1: 58, d: .1, g: .95, n: .4, nf: 600, cut: 1200, t0: .09 }); };
const T8 = () => { thock({ f0: 160, f1: 62, d: .08, g: .9, n: .45, nf: 650, cut: 1300 }); thock({ f0: 215, f1: 82, d: .085, g: .9, n: .45, nf: 700, cut: 1400, t0: .085 }); };
const SND = { nav: T1, tick: T4, on: T8, off: T7 };
function play(n) { if (S.settings.sound && SND[n]) SND[n](); }
document.addEventListener('pointerdown', () => { try { if (S.settings.sound) actx(); } catch (e) { } }, { passive: true });

let toastT = null;
function toast(m) { const t = $('#toast'); if (!t) return; t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600); }

/* ---------- Schermate sovrapposte ---------- */
const LAY = [];
function openLayer(kind, fn, after) {
  const el = document.createElement('div'); el.className = 'lay l-' + kind; $('#layer').appendChild(el);
  const L = { el, fn, kind, after, noRepaint: false }; LAY.push(L); paintLayer(L);
  try { history.pushState({ l: LAY.length }, ''); } catch (e) { }
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
  return L;
}
function paintLayer(L) {
  const sc = L.el.querySelector('.scroll'), y = sc ? sc.scrollTop : 0;
  L.el.innerHTML = L.fn(); const n = L.el.querySelector('.scroll'); if (n) n.scrollTop = y; if (L.after) L.after(L.el);
}
function popLayer() { const L = LAY.pop(); if (!L) return; if (L.onClose) { try { L.onClose(); } catch (e) { } } L.el.classList.remove('on'); setTimeout(() => L.el.remove(), 380); }
function closeLayer() { if (!LAY.length) return; let ok = false; try { history.back(); ok = true; } catch (e) { } if (!ok) popLayer(); }
window.addEventListener('popstate', () => { if (LAY.length) popLayer(); });
function repaint() { LAY.filter(L => !L.noRepaint).forEach(paintLayer); render(true); }
const sheetHtml = inner => '<div class="back" data-a="close"></div><div class="sheet scroll"><div class="in">' + inner + '</div></div>';
const pageHtml = inner => '<div class="page scroll"><div class="in">' + inner + '</div></div>';
ACT.close = () => { play('nav'); closeLayer(); };

/* ---------- Mattoncini ---------- */
const icb = (a, ic, label, extra) => '<button class="ic" data-a="' + a + '" aria-label="' + label + '" ' + (extra || '') + '><i class="ti ti-' + ic + '"></i></button>';
const mini = (a, ic, label, extra) => '<button class="mini" data-a="' + a + '" aria-label="' + label + '" ' + (extra || '') + '><i class="ti ti-' + ic + '"></i></button>';
const chip = (a, onn, label, extra) => '<button class="chip' + (onn ? ' on' : '') + '" data-a="' + a + '" ' + (extra || '') + '>' + label + '</button>';
const sw = (onn, a, extra) => '<button class="sw' + (onn ? ' on' : '') + '" role="switch" aria-checked="' + !!onn + '" data-a="' + a + '" ' + (extra || '') + '></button>';
const hdr = (sm, t, right) => '<div class="h"><div><small>' + sm + '</small><b>' + esc(t) + '</b></div><div class="hr">' + (right || '') + '</div></div>';
const val = (f, n) => f.elements[n] ? f.elements[n].value : '';
const ti = n => '<i class="ti ti-' + n + '" aria-hidden="true"></i>';
function formSheet(kind, title, body, data, submitLabel, extraBtns) {
  const attrs = Object.keys(data || {}).map(k => ' data-' + k + '="' + esc(data[k]) + '"').join('');
  return sheetHtml('<form data-f="' + kind + '"' + attrs + ' autocomplete="off"><div class="sh-h"><b>' + esc(title) + '</b>' + icb('close', 'x', 'Chiudi') + '</div>' + body + '<div class="btns">' + (extraBtns || '') + '<button type="submit" class="btn pri">' + ti('check') + ' ' + (submitLabel || 'Salva') + '</button></div></form>');
}
const fld = (label, name, value, ex) => '<label>' + label + '<input name="' + name + '" value="' + esc(value == null ? '' : value) + '" ' + (ex || '') + '></label>';
function openForm(kind, title, body, data, submitLabel, extraBtns) {
  const L = openLayer('sheet', () => formSheet(kind, title, body, data, submitLabel, extraBtns)); L.noRepaint = true;
  setTimeout(() => { const i = $('input[name]', L.el); if (i && !i.value) i.focus(); }, 420); return L;
}
document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-f]'); if (!f) return; e.preventDefault();
  const h = FORM[f.dataset.f]; if (!h) return;
  if (h(f, f.dataset) !== false) { play('nav'); closeLayer(); setTimeout(repaint, 60); }
});
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  const f = ACT[el.dataset.a]; if (f) { e.preventDefault(); f(el, e); }
});
document.addEventListener('input', e => { const el = e.target.closest('[data-i]'); if (el && INP[el.dataset.i]) INP[el.dataset.i](el, e); });
document.addEventListener('change', e => { const x = e.target.closest('[data-c]'); if (x && CHG[x.dataset.c]) CHG[x.dataset.c](x, e); });
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.sw[data-a]')) { e.preventDefault(); e.target.click(); } });

/* ---------- Schermate principali ---------- */
const TABS = [['copioni', 'Copioni', 'books'], ['scrivi', 'Scrivi', 'pencil'], ['scene', 'Scene', 'list-details'], ['archivio', 'Archivio', 'users'], ['auto', 'Automatismi', 'wand']];
function buildTabs() { $('#tabs').innerHTML = TABS.map(t => '<button class="tab" data-a="tab" data-t="' + t[0] + '"><i class="ti ti-' + t[2] + '"></i>' + t[1] + '</button>').join(''); }
function render(keep) {
  const v = $('#view'); if (!v) return;
  if (V.last && V.last !== V.tab && LEAVE[V.last]) LEAVE[V.last]();
  const y = v.scrollTop; V.last = V.tab; VIEW[V.tab](v, !!keep);
  if (keep) v.scrollTop = y; else if (V.tab !== 'scrivi') v.scrollTop = 0;
  $$('.tab').forEach(t => t.classList.toggle('on', t.dataset.t === V.tab));
}
ACT.tab = el => { if (V.tab === el.dataset.t) return; play('nav'); V.tab = el.dataset.t; render(false); };
const goTab = t => { V.tab = t; render(false); };

/* ---------- Impostazioni ---------- */
function settingsHtml() {
  const s = S.settings;
  return pageHtml(hdr('MY SCRIPTS', 'Impostazioni', icb('close', 'x', 'Chiudi')) +
    '<div class="sr"><span>Tema scuro</span>' + sw(s.dark, 'dark') + '</div>' +
    '<div class="sr"><span>Colore accento</span><input type="range" id="hue" min="0" max="359" value="' + s.hue + '" data-i="hue" aria-label="Colore accento"></div>' +
    '<div class="sr"><span>Dimensione del testo<small>Nell’editor, in pixel</small></span><input type="range" min="11" max="22" value="' + s.fsize + '" data-i="fsize" aria-label="Dimensione del testo"></div>' +
    '<div class="sr"><span>Suoni al tocco</span>' + sw(s.sound, 'snd') + '</div>' +
    '<div class="sr"><span>Volume</span><input type="range" min="10" max="100" value="' + s.vol + '" data-i="vol" data-c="vol" aria-label="Volume"></div>' +
    '<div class="sec">Correttore ortografico</div>' +
    '<div class="sr"><span>Italiano</span>' + sw(s.it, 'lang', 'data-l="it"') + '</div>' +
    '<div class="sr"><span>Inglese<small>Una parola è segnata solo se manca in tutte le lingue attive</small></span>' + sw(s.en, 'lang', 'data-l="en"') + '</div>' +
    '<div class="sec">Carta per i nuovi copioni</div>' +
    '<div class="chips">' + chip('paperDef', s.paper === 'A4', 'A4', 'data-p="A4"') + chip('paperDef', s.paper === 'Letter', 'Letter', 'data-p="Letter"') + '</div>' +
    '<div class="sec">Salvataggio</div>' +
    '<div class="sm" style="margin-bottom:10px">I tuoi copioni stanno nella memoria del telefono. Fai ogni tanto un backup: è un file che contiene tutto.' + (s.lastBackup ? ' Ultimo: ' + new Date(s.lastBackup).toLocaleDateString('it-IT') + '.' : '') + '</div>' +
    '<div class="btns"><button class="btn" data-a="backupExport">' + ti('download') + ' Esporta backup</button><button class="btn" data-a="backupImport">' + ti('upload') + ' Importa backup</button></div>');
}
ACT.settings = () => { play('nav'); openLayer('page', settingsHtml).noRepaint = true; };
ACT.dark = el => { S.settings.dark = !S.settings.dark; applyTheme(); save(); play(S.settings.dark ? 'on' : 'off'); el.classList.toggle('on', S.settings.dark); };
ACT.snd = el => { S.settings.sound = !S.settings.sound; save(); el.classList.toggle('on', S.settings.sound); if (S.settings.sound) play('on'); };
ACT.lang = el => { const k = el.dataset.l; S.settings[k] = !S.settings[k]; save(); el.classList.toggle('on', S.settings[k]); play(S.settings[k] ? 'on' : 'off'); if (window.Spell) Spell.refreshAll(); };
ACT.paperDef = el => { S.settings.paper = el.dataset.p; save(); play('tick'); $$('[data-a="paperDef"]').forEach(c => c.classList.toggle('on', c === el)); };
INP.hue = el => { S.settings.hue = +el.value; applyTheme(); save(); };
INP.fsize = el => { S.settings.fsize = +el.value; applyTheme(); save(); };
INP.vol = el => { S.settings.vol = +el.value; save(); };
CHG.vol = () => play('nav');
