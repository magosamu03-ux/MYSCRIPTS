'use strict';
/* MY SCRIPTS — editor di scrittura: righe-elemento, automatismi, suggerimenti, numerazione, pagine */
const Editor = (() => {
  const CE = (() => { try { const d = document.createElement('div'); d.contentEditable = 'plaintext-only'; return d.contentEditable === 'plaintext-only' ? 'plaintext-only' : 'true'; } catch (e) { return 'true'; } })();
  const ED = { id: null, undo: [], redo: [], pid: null, lastSnap: 0, jump: null };
  const A = {};
  const doc = () => $('#doc');
  const lines = () => P().lines;
  const lineOf = id => lines().find(l => l.id === id);
  const blOf = id => $('.bl[data-id="' + id + '"]', doc());
  const txOf = bl => bl.querySelector('.tx');
  const curBl = () => ED.id ? blOf(ED.id) : null;

  /* ---------- annulla / ripeti ---------- */
  const state = () => JSON.stringify({ l: P().lines, s: P().sc });
  function snap(force) {
    const now = Date.now(); if (!force && now - ED.lastSnap < 900 && ED.undo.length) return;
    ED.lastSnap = now; ED.undo.push(state()); if (ED.undo.length > 400) ED.undo.shift(); ED.redo = [];
  }
  function restore(s) { const o = JSON.parse(s); const keep = ED.id; P().lines = o.l; P().sc = o.s || {}; build(); touch(); const bl = (keep && blOf(keep)) || $$('.bl', doc()).pop(); if (bl) focusBl(bl, true); }
  A.undo = () => { if (!ED.undo.length) { toast('Niente da annullare'); return; } ED.redo.push(state()); restore(ED.undo.pop()); play('tick'); };
  A.redo = () => { if (!ED.redo.length) { toast('Niente da ripetere'); return; } ED.undo.push(state()); restore(ED.redo.pop()); play('tick'); };

  /* ---------- blocchi ---------- */
  function setAttrs(bl, t) {
    bl.className = 'bl t-' + t + (bl.classList.contains('cur') ? ' cur' : ''); bl.dataset.t = t; { const x = bl.querySelector('.tx'); if (x) x.setAttribute('spellcheck', (t === 'az' || t === 'dial' || t === 'paren') ? 'true' : 'false'); }
    const tx = txOf(bl); tx.dataset.ph = TNAME[t];
    tx.setAttribute('autocapitalize', (t === 'scena' || t === 'pers' || t === 'shot' || t === 'trans') ? 'characters' : (t === 'paren' ? 'none' : 'sentences'));
  }
  function mk(l) {
    const d = document.createElement('div'); d.dataset.id = l.id;
    d.innerHTML = '<span class="no"></span><div class="tx" contenteditable="' + CE + '" spellcheck="true" autocorrect="on" lang="it" enterkeyhint="enter" role="textbox"></div>';
    txOf(d).textContent = l.x || ''; setAttrs(d, l.t); return d;
  }
  function build() {
    const d = doc(); if (!d) return; d.innerHTML = ''; lines().forEach(l => d.appendChild(mk(l))); refresh(true);
  }
  function caretOff(tx) {
    const s = window.getSelection(); if (!s.rangeCount || !tx.contains(s.anchorNode)) return tx.textContent.length;
    const r = s.getRangeAt(0).cloneRange(); r.selectNodeContents(tx); r.setEnd(s.anchorNode, s.anchorOffset); return r.toString().length;
  }
  function focusBl(bl, atEnd) {
    const tx = txOf(bl); tx.focus({ preventScroll: true }); const r = document.createRange(); r.selectNodeContents(tx); r.collapse(!atEnd);
    const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); ED.id = bl.dataset.id; markCur(); ensureCaret();
  }
  function markCur() { $$('.bl.cur').forEach(b => b.classList.remove('cur')); const b = curBl(); if (b) b.classList.add('cur'); }
  function ensureCaret() {
    [30, 160, 380].forEach(ms => setTimeout(() => {
      const v = $('#view'), s = window.getSelection(); if (!v || V.tab !== 'scrivi' || !s.rangeCount || !document.activeElement || !document.activeElement.closest('#doc')) return;
      placeBar();
      let rc = s.getRangeAt(0).getClientRects()[0];
      if (!rc || !rc.height) { const bl = curBl(); rc = bl ? bl.getBoundingClientRect() : null; }
      if (!rc) return; const vr = v.getBoundingClientRect(), bottom = vr.bottom - 48, top = vr.top + 56;
      if (rc.bottom > bottom) v.scrollTop += rc.bottom - bottom; else if (rc.top < top) v.scrollTop -= top - rc.top;
    }, ms));
  }
  function setType(l, t) {
    snap(true); l.t = t; const bl = blOf(l.id); if (bl) setAttrs(bl, t); touch(); refresh(); if (bl) { markCur(); } sugg();
  }
  function insertAfter(id, t, x, before) {
    snap(true); const arr = lines(), i = arr.findIndex(l => l.id === id), l = { id: uid(), t, x: x || '' };
    arr.splice(before ? i : i + 1, 0, l); const ref = blOf(id), bl = mk(l); doc().insertBefore(bl, before ? ref : ref.nextSibling); touch(); return { l, bl };
  }
  function removeLine(id) {
    const arr = lines(); if (arr.length <= 1) return false; snap(true); const i = arr.findIndex(l => l.id === id), bl = blOf(id);
    const prev = bl.previousElementSibling && bl.previousElementSibling.classList.contains('pgm') ? bl.previousElementSibling.previousElementSibling : bl.previousElementSibling;
    arr.splice(i, 1); bl.remove(); touch(); refresh(); const pb = prev && prev.classList.contains('bl') ? prev : $('.bl', doc()); if (pb) focusBl(pb, true); return true;
  }
  const nextType = t => on('flow') ? NEXT[t] : t;

  /* ---------- Invio, Tab ---------- */
  /* completamento in linea (come WriterSolo): testo sfumato dopo il cursore, Invio lo accetta */
  let ghostTo = null;
  function caretAtEnd(tx) {
    const s = window.getSelection(); if (!s.rangeCount || !s.isCollapsed || !tx.contains(s.anchorNode)) return false;
    const r = document.createRange(); r.selectNodeContents(tx); r.setStart(s.anchorNode, s.anchorOffset); return r.toString().length === 0;
  }
  function setGhost(tx, to) {
    $$('.tx[data-gh]').forEach(t => { if (t !== tx) delete t.dataset.gh; });
    const x = tx ? tx.textContent : '';
    if (tx && to && to.length > x.length) { ghostTo = to; tx.dataset.gh = to.slice(x.length); } else { ghostTo = null; if (tx) delete tx.dataset.gh; }
  }
  function pickGhost(l, x, items) {
    if (!x.trim() || l.t === 'az' || l.t === 'dial' || l.t === 'paren') return null;
    const u = x.toUpperCase(), c = items.filter(i => i.to && i.to.length > x.length && i.to.toUpperCase().startsWith(u) && !i.cls);
    if (!c.length) return null;
    return (l.t === 'pers' ? c[0] : c.slice().sort((a, b) => a.to.length - b.to.length)[0]).to;
  }
  function acceptGhost(bl) {
    const tx = txOf(bl), l = lineOf(bl.dataset.id); if (!ghostTo || !caretAtEnd(tx)) return false;
    snap(true); const to = ghostTo; tx.textContent = to; l.x = to; setGhost(tx, null);
    const r = document.createRange(); r.selectNodeContents(tx); r.collapse(false); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
    onInput(bl); return true;
  }
  function doEnter(bl) {
    if (acceptGhost(bl)) return;
    const l = lineOf(bl.dataset.id), tx = txOf(bl), text = tx.textContent;
    if (text.trim() === '' && on('dbl')) { setType(l, l.t === 'az' ? 'scena' : 'az'); return; }
    const c = caretOff(tx);
    if (c === 0 && text.length > 0) { const r = insertAfter(l.id, l.t, '', true); refresh(true); markCur(); return; }
    if (c < text.length) {
      const left = text.slice(0, c), right = text.slice(c); snap(true); l.x = left; tx.textContent = left;
      const t = (l.t === 'az' || l.t === 'dial') ? l.t : nextType(l.t); const r = insertAfter(l.id, t, right); refresh(true); focusBl(r.bl, false); return;
    }
    const r = insertAfter(l.id, nextType(l.t), ''); refresh(true); focusBl(r.bl, true);
  }
  function doTab(bl) {
    if (!on('tab')) return; const l = lineOf(bl.dataset.id), n = S.auto.tab[l.t] || DEF_TAB[l.t]; if (n && n !== l.t) setType(l, n);
  }

  /* ---------- aggiornamento del modello ---------- */
  const INTRO_RE = () => new RegExp('^(' + S.intro.map(z => z.replace(/\.$/, '').replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&')).sort((a, b) => b.length - a.length).join('|') + ')\\.?\\s', 'i');
  function recognize(l, bl) {
    const x = l.x;
    if (l.t === 'az' && on('scene') && INTRO_RE().test(x)) { setType(l, 'scena'); toast('Riconosciuta un’intestazione di scena'); return; }
    if ((l.t === 'az') && on('trans')) { const u = x.trim().toUpperCase(); if (u && (S.trans.some(t => t.toUpperCase() === u) || /^[A-ZÀ-Ü .'-]{2,}TO:$/.test(u))) { setType(l, 'trans'); toast('Riconosciuta una transizione'); return; } }
    if (l.t === 'dial' && on('paren') && /^\(/.test(x)) { setType(l, 'paren'); }
  }
  function onInput(bl) {
    const l = lineOf(bl.dataset.id); if (!l) return; const tx = txOf(bl);
    if (tx.textContent.indexOf('\n') > -1) { tx.textContent = tx.textContent.replace(/\n/g, ' '); }
    snap(false); l.x = tx.textContent; touch(); recognize(l, bl); refreshSoon(); sugg(); Spell.soon(); ensureCaret();
  }

  /* ---------- numeri, (CONT'D), pagine ---------- */
  let rt = null; const refreshSoon = () => { clearTimeout(rt); rt = setTimeout(() => refresh(false), 260); };
  function refresh(full) {
    const d = doc(); if (!d) return; const p = P(), o = OPTS(p), L = p.lines;
    const nums = numberLines(L, o), cd = cdMap(L, o.cdOn);
    $$('.bl', d).forEach(bl => {
      const id = bl.dataset.id, n = nums[id] || '', no = bl.firstChild; if (no.textContent !== n) no.textContent = n;
      const tx = txOf(bl); if (cd[id]) tx.dataset.cd = o.contd; else if (tx.dataset.cd) delete tx.dataset.cd;
    });
    $$('.pgm', d).forEach(m => m.remove());
    let pc = 1;
    if (on('page')) {
      const pg = paginate(L, o); pc = pg.count; let shown = 0;
      L.forEach(l => {
        const sp = pg.startPage[l.id], bl = blOf(l.id); if (!bl) return;
        if (sp > shown) { const m = document.createElement('div'); m.className = 'pgm'; m.contentEditable = 'false'; m.textContent = 'pagina ' + (sp + 1); d.insertBefore(m, bl); shown = sp; }
        if (pg.splitAfter[l.id]) { const m = document.createElement('div'); m.className = 'pgm'; m.contentEditable = 'false'; m.textContent = (o.more ? o.moreText + ' · ' : '') + 'pagina ' + (shown + 2); d.insertBefore(m, bl.nextSibling); shown++; }
      });
    }
    const h = $('#pgc'); if (h) h.textContent = (on('page') ? 'Pag. ' + pc + ' · circa ' + pc + (pc === 1 ? ' minuto' : ' minuti') : lines().length + ' righe');
    Spell.refreshAll();
  }

  /* ---------- suggerimenti ---------- */
  const strip = s => String(s).toUpperCase().replace(/[.\s]/g, '');
  function mkShotMatches(q) {
    const u = strip(q); if (!u) return [];
    return S.shots.filter(s => (s.a && strip(s.a).startsWith(u)) || s.n.toUpperCase().replace(/[^A-ZÀ-Ü ]/g, '').split(' ').some(w => w.startsWith(u)) || s.n.toUpperCase().startsWith(q.toUpperCase().trim())).slice(0, 12);
  }
  const shotText = s => s.a ? (S.settings.dots ? dotify(s) : s.a.replace(/\./g, '')) : s.n.toUpperCase();
  function dotify(s) { const a = s.a; if (a.indexOf('.') > -1) return a; return (s.g === 'Misura' && /^[A-Z]{2,4}$/.test(a) && a !== 'EST') ? a.split('').join('.') + '.' : a; }
  A.shotText = shotText;
  function recentShots() { return (S.recent || []).map(id => S.shots.find(s => s.id === id)).filter(Boolean).slice(0, 8); }
  function computeSugg(bl) {
    const l = lineOf(bl.dataset.id), x = l.x, u = x.toUpperCase(), out = [], p = P();
    const put = (label, sub, to, cls) => out.push({ label, sub, to, cls });
    /* regole personali: es. in Inquadratura scrivo M */
    S.auto.custom.filter(r => r.on && r.t === l.t && strip(r.trig) === strip(x) && x.trim()).forEach(r => r.opts.forEach(o => put(o, '', /[:.]$/.test(o) && l.t !== 'shot' ? o : o + ' ')));
    if (out.length) return out;
    if (l.t === 'scena') {
      const m = INTRO_RE().exec(x + (/\s$/.test(x) ? '' : ''));
      if (!m && !/\s/.test(x.trim())) S.intro.filter(t => !u.trim() || t.toUpperCase().startsWith(u.trim())).forEach(t => put(t, '', t + ' '));
      else if (m) {
        const after = x.slice(m[0].length), sep = /^[-–]\s*/.exec(after), pre = x.slice(0, m[0].length + (sep ? sep[0].length : 0)), rest = after.slice(sep ? sep[0].length : 0), dash = rest.indexOf(' - ');
        if (dash < 0) deriveLuo(p, S.intro).filter(z => !rest.trim() || (z.startsWith(rest.trim().toUpperCase()) && z !== rest.trim().toUpperCase())).slice(0, 14).forEach(z => put(z, 'luogo', pre + z + ' - '));
        else { const part = rest.slice(dash + 3).trim().toUpperCase(); [...new Set(S.times)].filter(t => !part || t.startsWith(part)).forEach(t => put(t, 'momento', x.slice(0, pre.length + dash + 3) + t)); }
      }
      if (!out.length && /\s-\s*$/.test(x)) S.times.forEach(t => put(t, 'momento', x.replace(/\s-\s*$/, ' - ') + t));
    } else if (l.t === 'pers') {
      if (on('names')) {
        const all = derivePers(p).filter(n => n !== baseName(x));
        const order = []; for (let i = lines().length - 1; i >= 0; i--) { const q = lines()[i]; if (q.id === l.id) continue; if (q.t === 'pers') { const b = baseName(q.x); if (b && order.indexOf(b) < 0) order.push(b); } }
        const last = order[0];
        let ns = all.slice().sort((a, b) => { const ia = order.indexOf(a), ib = order.indexOf(b); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib); });
        if (on('smart') && !x.trim()) { /* l'altro interlocutore per primo, l'ultimo a parlare in fondo */ ns = ns.filter(n => n !== last).concat(ns.filter(n => n === last)); }
        ns.filter(n => !x.trim() || n.startsWith(u.trim())).slice(0, 12).forEach((n, i) => put(n, on('smart') && !x.trim() && i === 0 && n !== last ? 'interlocutore' : '', n));
      }
    } else if (l.t === 'shot') {
      const first = x.trim().split(/\s+/)[0] || '';
      if (!x.trim()) recentShots().forEach(s => put(shotText(s), s.n, shotText(s) + ' '));
      else if (x.trim().split(/\s+/).length === 1 && !/\s$/.test(x)) mkShotMatches(x.trim()).forEach(s => put(shotText(s), s.n, shotText(s) + ' '));
    } else if (l.t === 'trans') {
      S.trans.filter(t => !x.trim() || t.startsWith(u.trim())).slice(0, 12).forEach(t => put(t, '', t));
    }
    return out;
  }
  let sgItems = [], spItems = [];
  function sugg() {
    const bar = $('#etb .sg'); if (!bar) return; const bl = curBl(); if (!bl) { bar.innerHTML = ''; return; }
    const tx = txOf(bl), l = lineOf(bl.dataset.id); sgItems = computeSugg(bl); spItems = [];
    let h = '';
    const hit = (l.t === 'az' || l.t === 'dial' || l.t === 'paren') ? Spell.atCaret(tx) : null;
    if (hit) {
      Spell.suggest(hit.w).forEach(w => { spItems.push({ k: 'fix', w, hit }); });
      spItems.push({ k: 'ign', hit }); spItems.push({ k: 'gl', hit });
      h += spItems.map((s, i) => '<button class="opt sp" data-a="edSp" data-i="' + i + '">' + (s.k === 'fix' ? esc(s.w) : s.k === 'ign' ? 'Ignora' : '+ Glossario') + '</button>').join('');
    }
    setGhost(tx, caretAtEnd(tx) ? pickGhost(l, tx.textContent, sgItems) : null);
    h += sgItems.map((s, i) => '<button class="opt" data-a="edSg" data-i="' + i + '">' + esc(s.label) + (s.sub ? '<small>' + esc(s.sub) + '</small>' : '') + '</button>').join('');
    bar.innerHTML = h; $('#edt').textContent = TNAME[l.t];
  }
  A.sugg = sugg;
  ACT.edSg = el => {
    const bl = curBl(); if (!bl) return; const s = sgItems[+el.dataset.i]; if (!s) return; const l = lineOf(bl.dataset.id), tx = txOf(bl);
    snap(true); tx.textContent = s.to; l.x = s.to; if (l.t === 'shot') { const sh = S.shots.find(z => shotText(z) === s.label); if (sh) { S.recent = [sh.id].concat((S.recent || []).filter(i => i !== sh.id)).slice(0, 12); } }
    focusBl(bl, true); touch(); recognize(l, bl); refresh(); sugg(); play('tick');
  };
  ACT.edSp = el => {
    const bl = curBl(); if (!bl) return; const s = spItems[+el.dataset.i]; if (!s) return; const h = s.hit, l = lineOf(bl.dataset.id);
    if (s.k === 'fix') { snap(true); h.node.replaceData(h.s, h.e - h.s, s.w); const r = document.createRange(); r.setStart(h.node, h.s + s.w.length); r.collapse(true); const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); l.x = txOf(bl).textContent; touch(); }
    else if (s.k === 'ign') { Spell.ignoreWord(h.w); }
    else { const p = P(); p.gl = p.gl || []; if (p.gl.indexOf(h.w) < 0) p.gl.push(h.w); touch(); Spell.touch(); toast('Aggiunta al glossario del copione'); }
    Spell.refreshAll(); sugg(); play('tick');
  };

  /* ---------- eventi ---------- */
  function bind() {
    const d = doc(); if (!d || d._b) return; d._b = 1;
    d.addEventListener('beforeinput', e => {
      const tx = e.target.closest('.tx'); if (!tx) return; const bl = tx.parentNode;
      if (e.inputType === 'insertParagraph' || e.inputType === 'insertLineBreak') { e.preventDefault(); doEnter(bl); return; }
      if (e.inputType === 'deleteContentBackward' && tx.textContent === '' && caretOff(tx) === 0) { e.preventDefault(); if (!removeLine(bl.dataset.id)) toast('Resta almeno una riga'); }
    });
    d.addEventListener('input', e => { const tx = e.target.closest('.tx'); if (tx) onInput(tx.parentNode); });
    d.addEventListener('keydown', e => {
      const tx = e.target.closest('.tx'); if (!tx) return; const bl = tx.parentNode;
      if (e.key === 'Tab') { e.preventDefault(); doTab(bl); return; }
      if (e.key === 'ArrowUp' && caretOff(tx) === 0) { const p = bl.previousElementSibling; const pb = p && p.classList.contains('pgm') ? p.previousElementSibling : p; if (pb && pb.classList.contains('bl')) { e.preventDefault(); focusBl(pb, true); } }
      if (e.key === 'ArrowDown' && caretOff(tx) === tx.textContent.length) { const n = bl.nextElementSibling; const nb = n && n.classList.contains('pgm') ? n.nextElementSibling : n; if (nb && nb.classList.contains('bl')) { e.preventDefault(); focusBl(nb, false); } }
    });
    d.addEventListener('paste', e => {
      const tx = e.target.closest('.tx'); if (!tx) return; e.preventDefault();
      const t = (e.clipboardData || window.clipboardData).getData('text/plain').replace(/\r/g, ''); const parts = t.split('\n').filter((z, i, a) => z.trim() !== '' || a.length === 1);
      const bl = tx.parentNode; if (parts.length <= 1) { document.execCommand('insertText', false, (parts[0] || '').replace(/\n/g, ' ')); return; }
      snap(true); document.execCommand('insertText', false, parts[0]); let last = bl;
      parts.slice(1).forEach(z => { const lt = lineOf(last.dataset.id).t; const r = insertAfter(last.dataset.id, (lt === 'az' || lt === 'dial') ? lt : 'az', z.trim()); last = r.bl; });
      refresh(true); focusBl(last, true);
    });
    d.addEventListener('focusin', e => { const tx = e.target.closest('.tx'); if (!tx) return; ED.id = tx.parentNode.dataset.id; markCur(); showBar(true); sugg(); });
    d.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement || !document.activeElement.closest || (!document.activeElement.closest('#doc') && !document.activeElement.closest('#etb'))) showBar(false); }, 180));
  }
  document.addEventListener('selectionchange', () => { if (!doc() || !ED.id) return; clearTimeout(ED.st); ED.st = setTimeout(() => { const s = window.getSelection(); if (s.anchorNode && doc() && doc().contains(s.anchorNode)) { const bl = s.anchorNode.nodeType === 1 ? s.anchorNode.closest && s.anchorNode.closest('.bl') : s.anchorNode.parentElement && s.anchorNode.parentElement.closest('.bl'); if (bl && bl.dataset.id !== ED.id) { ED.id = bl.dataset.id; markCur(); } sugg(); } }, 70); });
  ['pointerdown', 'mousedown'].forEach(ev => document.addEventListener(ev, e => { if (e.target.closest && e.target.closest('#etb .eb, #etb .opt')) e.preventDefault(); }));
  function placeBar() {
    const b = $('#etb'); if (!b) return; const vv = window.visualViewport; const off = vv ? Math.max(0, window.innerHeight - (vv.height + vv.offsetTop)) : 0; b.style.bottom = off + 'px'; document.body.style.setProperty('--kbh', (off + (b.classList.contains('hide') ? 0 : b.offsetHeight)) + 'px');
    const kb = vv && (window.innerHeight - vv.height) > 120; document.body.classList.toggle('kbo', !!kb);
  }
  if (window.visualViewport) { visualViewport.addEventListener('resize', () => { placeBar(); ensureCaret(); }); visualViewport.addEventListener('scroll', placeBar); }
  function showBar(on_) {
    const b = $('#etb'); if (!b) return;
    if (on_ && V.tab === 'scrivi' && !LAY.length) { b.classList.remove('hide'); document.body.classList.add('kb'); placeBar(); }
    else { b.classList.add('hide'); document.body.classList.remove('kb'); }
  }
  function barHtml() {
    return '<div class="sgw"><button class="eb on tp" data-a="edType"><span id="edt">Azione</span> ' + ti('chevron-up') + '</button><div class="sg"></div></div><div class="bt"><button class="eb" data-a="edTab">Tab ' + ti('arrow-bar-to-right') + '</button><button class="eb" data-a="edEnter">' + ti('corner-down-left') + '</button><button class="eb" data-a="edShots" aria-label="Inquadrature">' + ti('camera') + '</button><button class="eb" data-a="edUndo" aria-label="Annulla">' + ti('arrow-back-up') + '</button><button class="eb" data-a="edRedo" aria-label="Ripeti">' + ti('arrow-forward-up') + '</button><button class="eb" data-a="edHide" aria-label="Chiudi tastiera">' + ti('keyboard-off') + '</button></div>';
  }
  ACT.edTab = () => { const b = curBl(); if (b) { doTab(b); play('tick'); focusBl(b, true); } };
  ACT.edEnter = () => { const b = curBl(); if (b) { doEnter(b); play('tick'); } };
  ACT.edUndo = () => A.undo(); ACT.edRedo = () => A.redo();
  document.addEventListener('selectionchange', () => { if (!ghostTo) return; const bl = curBl(); if (!bl || !caretAtEnd(txOf(bl))) setGhost(null, null); });
  ACT.edHide = () => { setGhost(null, null); if (document.activeElement) document.activeElement.blur(); showBar(false); };
  ACT.edShots = () => { if (window.openShots) openShots(true); };
  ACT.edType = () => {
    const b = curBl(); if (!b) return; const l = lineOf(b.dataset.id); play('nav');
    openLayer('sheet', () => sheetHtml('<div class="sh-h"><b>Tipo di riga</b>' + icb('close', 'x', 'Chiudi') + '</div>' + TYPES.map(t => '<div class="rw" data-a="edSetT" data-t="' + t + '"><div class="g"><div class="t1">' + TNAME[t] + '</div></div>' + (l.t === t ? ti('check') : '') + '</div>').join(''))).noRepaint = true;
  };
  ACT.edSetT = el => { const id = ED.id; closeLayer(); setTimeout(() => { const l = lineOf(id); if (l) { setType(l, el.dataset.t); const b = blOf(id); if (b) focusBl(b, true); } }, 400); };
  A.insertShot = text => {
    const id = ED.id, l = id && lineOf(id); if (!l) return false; snap(true); l.t = 'shot'; l.x = text; const bl = blOf(id); setAttrs(bl, 'shot'); txOf(bl).textContent = text; touch(); refresh(); setTimeout(() => focusBl(bl, true), 380); return true;
  };

  /* ---------- schermata ---------- */
  VIEW.scrivi = v => {
    const p = P(); if (ED.pid !== p.id) { ED.pid = p.id; ED.undo = []; ED.redo = []; ED.id = null; }
    if (!p.lines.length) p.lines.push({ id: uid(), t: 'scena', x: '' });
    v.innerHTML = '<div class="scr-in">' + hdr('Copione', p.title, icb('settings', 'settings', 'Impostazioni') + icb('goCop', 'books', 'Tutti i copioni')) +
      '<div class="dochead"><span id="pgc"></span><span id="spst"></span></div><div id="doc"></div></div>';
    let b = $('#etb'); b.innerHTML = barHtml();
    build(); bind(); Spell.load();
    const j = ED.jump; ED.jump = null;
    if (j) { const bl = blOf(j); if (bl) setTimeout(() => { bl.scrollIntoView({ block: 'start' }); const f = $('.bl[data-id="' + j + '"]'); }, 30); }
  };
  ACT.goCop = () => { play('nav'); goTab('copioni'); };
  ACT.settingsBtn = ACT.settings;
  LEAVE.scrivi = () => { const f = P().lines; saveNow(); showBar(false); if (window.CSS && CSS.highlights) CSS.highlights.delete('spell'); };
  A.jump = id => { ED.jump = id; V.tab = 'scrivi'; render(false); };
  A.refresh = () => refresh(true);
  A.build = build;
  A.curId = () => ED.id;
  A.resetUndo = () => { ED.undo = []; ED.redo = []; };
  return A;
})();
