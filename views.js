'use strict';
/* MY SCRIPTS — schermate: Copioni, Scene, Archivio, Automatismi, Inquadrature, elenchi */
const COL = ['#e24b4a', '#f08c2e', '#e8c13a', '#4caf50', '#2bb3a4', '#378ADD', '#7b61ff', '#d4537e'];
const selOpts = (list, sel) => list.map(o => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(sel) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('');
const ago = t => { const d = Math.floor((Date.now() - t) / 864e5); return d <= 0 ? 'oggi' : d === 1 ? 'ieri' : d + ' giorni fa'; };

/* ============ COPIONI ============ */
VIEW.copioni = v => {
  const rows = S.projects.slice().sort((a, b) => b.upd - a.upd).map(p => {
    const pc = paginate(p.lines, OPTS(p)).count;
    return '<div class="rw" data-a="openCop" data-id="' + p.id + '"><div class="g"><div class="t1">' + esc(p.title) + '</div><div class="sm">' + pc + (pc === 1 ? ' pagina' : ' pagine') + (p.author ? ' · ' + esc(p.author) : '') + ' · modificato ' + ago(p.upd) + '</div></div>' + (p.id === S.cur ? '<span class="bdg">aperto</span>' : '') + mini('copMenu', 'dots', 'Opzioni', 'data-id="' + p.id + '"') + '</div>';
  }).join('');
  v.innerHTML = '<div class="scr-in">' + hdr('MY SCRIPTS', 'Copioni', icb('addCop', 'plus', 'Aggiungi') + icb('settings', 'settings', 'Impostazioni')) + rows +
    '<div class="sm" style="margin-top:16px">Ogni copione ha le sue scene, i suoi personaggi, luoghi e parole del glossario.</div></div>';
};
ACT.openCop = el => { S.cur = el.dataset.id; save(); play('nav'); goTab('scrivi'); };
ACT.addCop = () => {
  play('nav');
  openLayer('sheet', () => sheetHtml('<div class="sh-h"><b>Aggiungi</b>' + icb('close', 'x', 'Chiudi') + '</div>' +
    '<div class="rw" data-a="newCop"><div class="g"><div class="t1">Nuovo copione</div><div class="sm">Parti da una pagina vuota</div></div>' + ti('chevron-right') + '</div>' +
    '<div class="rw" data-a="importFile"><div class="g"><div class="t1">Importa file</div><div class="sm">.myscript, .fountain, .fdx, .txt</div></div>' + ti('chevron-right') + '</div>')).noRepaint = true;
};
ACT.newCop = () => { closeLayer(); setTimeout(() => openForm('cop', 'Nuovo copione', fld('Titolo', 'title', '', 'placeholder="Es. Il corridoio" maxlength="80"') + fld('Autore (facoltativo)', 'author', '', 'maxlength="60"'), {}, 'Crea'), 420); };
FORM.cop = (f, d) => {
  const t = val(f, 'title').trim(); if (!t) { toast('Scrivi il titolo'); return false; }
  if (d.id) { const p = S.projects.find(x => x.id === d.id); if (p) { p.title = t; p.author = val(f, 'author').trim(); touch(p); } }
  else { const p = newProject(t, val(f, 'author').trim()); p.o = { paper: S.settings.paper }; S.projects.push(p); S.cur = p.id; save(); V.tab = 'scrivi'; }
};
ACT.copMenu = el => {
  const id = el.dataset.id, p = S.projects.find(x => x.id === id); if (!p) return; play('nav');
  const r = (a, ic, t, sub, cls) => '<div class="rw" data-a="' + a + '" data-id="' + id + '"><div class="g"><div class="t1"' + (cls ? ' style="color:var(--bad)"' : '') + '>' + t + '</div>' + (sub ? '<div class="sm">' + sub + '</div>' : '') + '</div>' + ti(ic) + '</div>';
  openLayer('sheet', () => sheetHtml('<div class="sh-h"><b>' + esc(p.title) + '</b>' + icb('close', 'x', 'Chiudi') + '</div>' +
    r('openCop', 'pencil', 'Apri e scrivi') + r('projOpts', 'adjustments', 'Dati e opzioni', 'Titolo, autore, carta, numerazioni') + r('exportMenu', 'file-export', 'Esporta', '.myscript, Fountain, Final Draft, PDF, testo') + r('dupCop', 'copy', 'Duplica') + r('delCop', 'trash', 'Elimina', '', 1))).noRepaint = true;
};
ACT.dupCop = el => { const p = S.projects.find(x => x.id === el.dataset.id); if (!p) return; const c = JSON.parse(JSON.stringify(p)); c.id = uid(); c.title += ' (copia)'; c.upd = Date.now(); const m = {}; c.lines.forEach(l => { const n = uid(); m[l.id] = n; l.id = n; }); const sc = {}; Object.keys(c.sc || {}).forEach(k => { if (m[k]) sc[m[k]] = c.sc[k]; }); c.sc = sc; S.projects.push(c); save(); closeLayer(); setTimeout(repaint, 60); toast('Copione duplicato'); };
ACT.delCop = el => {
  const p = S.projects.find(x => x.id === el.dataset.id); if (!p) return;
  if (!confirm('Eliminare "' + p.title + '"? Non si può annullare. Fai prima un’esportazione se ti serve.')) return;
  S.projects = S.projects.filter(x => x !== p); if (!S.projects.length) S.projects.push(newProject('Il mio primo copione')); if (S.cur === p.id) S.cur = S.projects[0].id; save(); play('off'); closeLayer(); setTimeout(repaint, 60);
};
/* opzioni del copione */
function projOptsHtml(id) {
  const p = S.projects.find(x => x.id === id), o = p.o = p.o || {}, s = (k, d) => o[k] === undefined ? d : o[k];
  return pageHtml(hdr('Copione', 'Dati e opzioni', icb('close', 'x', 'Chiudi')) +
    '<label>Titolo<input value="' + esc(p.title) + '" data-i="ptitle" data-id="' + id + '" maxlength="80"></label><label>Autore<input value="' + esc(p.author || '') + '" data-i="pauthor" data-id="' + id + '" maxlength="60"></label>' +
    '<div class="fl2">Carta</div><div class="chips">' + chip('pPaper', (o.paper || 'A4') === 'A4', 'A4', 'data-id="' + id + '" data-p="A4"') + chip('pPaper', o.paper === 'Letter', 'Letter', 'data-id="' + id + '" data-p="Letter"') + '</div>' +
    '<div class="sr"><span>Numera le scene<small>1) 2) 3) …</small></span>' + sw(s('numer', true), 'pOpt', 'data-id="' + id + '" data-k="numer"') + '</div>' +
    '<div class="sr"><span>Numera le righe<small>Un numero per ogni riga di testo</small></span>' + sw(s('lnum', true), 'pOpt', 'data-id="' + id + '" data-k="lnum"') + '</div>' +
    '<div class="sr"><span>Le righe ricominciano a ogni scena</span>' + sw(s('restart', true), 'pOpt', 'data-id="' + id + '" data-k="restart"') + '</div>' +
    '<div class="sr"><span>Numeri anche nel PDF e nel testo<small>Scene e righe nel margine sinistro</small></span>' + sw(!!o.pnum, 'pOpt', 'data-id="' + id + '" data-k="pnum"') + '</div>');
}
ACT.projOpts = el => { const id = el.dataset.id; closeLayer(); setTimeout(() => openLayer('page', () => projOptsHtml(id)).noRepaint = true, 420); };
ACT.pOpt = el => { const p = S.projects.find(x => x.id === el.dataset.id), k = el.dataset.k; p.o = p.o || {}; const cur = p.o[k] === undefined ? (k !== 'pnum') : p.o[k]; p.o[k] = !cur; touch(p); el.classList.toggle('on', p.o[k]); play(p.o[k] ? 'on' : 'off'); };
ACT.pPaper = el => { const p = S.projects.find(x => x.id === el.dataset.id); p.o = p.o || {}; p.o.paper = el.dataset.p; touch(p); $$('[data-a="pPaper"]').forEach(c => c.classList.toggle('on', c === el)); play('tick'); };
INP.ptitle = el => { const p = S.projects.find(x => x.id === el.dataset.id); p.title = el.value || 'Senza titolo'; touch(p); };
INP.pauthor = el => { const p = S.projects.find(x => x.id === el.dataset.id); p.author = el.value; touch(p); };

/* ============ SCENE ============ */
VIEW.scene = v => {
  const p = P(), sl = sceneList(p), o = OPTS(p);
  const rows = sl.map((s, i) => {
    const m = (p.sc || {})[s.id] || {}, c = m.c >= 0 && m.c != null ? COL[m.c] : null;
    return '<div class="rw sceneRw" data-a="sceneOpen" data-id="' + s.id + '"><div class="dot" style="background:' + (c || 'transparent') + ';border:1.5px solid ' + (c || 'var(--bd)') + '"></div><div class="nm">' + (o.numer ? s.n + ')' : '') + '</div><div class="g"><div class="t1 mono" style="font-size:14px">' + esc(String(s.x || '').toUpperCase() || 'SCENA SENZA TITOLO') + '</div><div class="sm">' + s.count + (s.count === 1 ? ' riga' : ' righe') + (m.n ? ' · ' + esc(m.n.slice(0, 60)) : '') + '</div></div>' +
      mini('sceneMove', 'arrow-up', 'Su', 'data-id="' + s.id + '" data-s="-1"') + mini('sceneMove', 'arrow-down', 'Giù', 'data-id="' + s.id + '" data-s="1"') + '</div>';
  }).join('');
  v.innerHTML = '<div class="scr-in">' + hdr(p.title, 'Scene', icb('settings', 'settings', 'Impostazioni')) + (rows || '<div class="empty">Ancora nessuna scena. Scrivi un’intestazione come INT. CUCINA - GIORNO.</div>') + '<div class="sm" style="margin-top:14px">Tocca una scena per colore, nota e vai alla scena. Le frecce spostano la scena intera.</div></div>';
};
function sceneRanges(p) { const idx = []; p.lines.forEach((l, i) => { if (l.t === 'scena') idx.push(i); }); return idx.map((s, k) => [s, k + 1 < idx.length ? idx[k + 1] : p.lines.length]); }
ACT.sceneMove = (el, e) => {
  e.stopPropagation(); const p = P(), id = el.dataset.id, d = +el.dataset.s, R = sceneRanges(p), k = R.findIndex(r => p.lines[r[0]].id === id), j = k + d;
  if (k < 0 || j < 0 || j >= R.length) return; const a = Math.min(k, j), b = Math.max(k, j);
  const A = p.lines.slice(R[a][0], R[a][1]), B = p.lines.slice(R[b][0], R[b][1]);
  p.lines = p.lines.slice(0, R[a][0]).concat(B, A, p.lines.slice(R[b][1])); touch(); play('tick'); render(true);
};
function sceneSheet(id) {
  const p = P(), m = (p.sc || {})[id] || {}, l = p.lines.find(x => x.id === id), s = sceneList(p).find(x => x.id === id);
  return sheetHtml('<div class="sh-h"><b>' + (s ? s.n + ') ' : '') + esc(String(l.x || '').toUpperCase() || 'Scena') + '</b>' + icb('close', 'x', 'Chiudi') + '</div>' +
    '<div class="fl2">Colore</div><div class="tyl">' + [-1].concat(COL.map((c, i) => i)).map(i => '<button class="ic" style="width:38px;height:38px;border-radius:50%;background:' + (i < 0 ? 'transparent' : COL[i]) + ';' + (m.c === i || (i < 0 && (m.c == null || m.c < 0)) ? 'outline:3px solid var(--a);outline-offset:2px' : '') + '" data-a="sceneCol" data-id="' + id + '" data-c="' + i + '" aria-label="Colore ' + i + '">' + (i < 0 ? ti('x') : '') + '</button>').join('') + '</div>' +
    '<label style="margin-top:14px">Nota<textarea data-i="sceneNote" data-id="' + id + '" placeholder="Appunti su questa scena">' + esc(m.n || '') + '</textarea></label>' +
    '<div class="btns"><button class="btn" data-a="sceneGo" data-id="' + id + '">' + ti('arrow-right') + ' Vai alla scena</button><button class="btn danger" data-a="sceneDel" data-id="' + id + '">' + ti('trash') + ' Elimina</button></div>');
}
ACT.sceneOpen = el => { const id = el.dataset.id; play('nav'); openLayer('sheet', () => sceneSheet(id)); };
ACT.sceneCol = el => { const p = P(); p.sc = p.sc || {}; const m = p.sc[el.dataset.id] = p.sc[el.dataset.id] || {}; m.c = +el.dataset.c; touch(); play('tick'); LAY[LAY.length - 1] && paintLayer(LAY[LAY.length - 1]); render(true); };
INP.sceneNote = el => { const p = P(); p.sc = p.sc || {}; const m = p.sc[el.dataset.id] = p.sc[el.dataset.id] || {}; m.n = el.value; touch(); };
ACT.sceneGo = el => { const id = el.dataset.id; closeLayer(); setTimeout(() => Editor.jump(id), 420); };
ACT.sceneDel = el => {
  const p = P(), R = sceneRanges(p), k = R.findIndex(r => p.lines[r[0]].id === el.dataset.id); if (k < 0) return;
  if (!confirm('Eliminare questa scena e tutte le sue ' + (R[k][1] - R[k][0]) + ' righe?')) return;
  p.lines.splice(R[k][0], R[k][1] - R[k][0]); if (!p.lines.length) p.lines.push({ id: uid(), t: 'scena', x: '' }); delete (p.sc || {})[el.dataset.id]; touch(); Editor.resetUndo(); play('off'); closeLayer(); setTimeout(repaint, 60);
};

/* ============ ARCHIVIO ============ */
VIEW.archivio = v => {
  const p = P(), pers = derivePers(p), luo = deriveLuo(p, S.intro), cnt = {};
  p.lines.forEach(l => { if (l.t === 'pers') { const b = baseName(l.x); cnt[b] = (cnt[b] || 0) + 1; } });
  const ch = (a, items, fmt) => items.map(x => '<span class="cp" data-a="' + a + '" data-v="' + esc(x) + '">' + esc(fmt ? fmt(x) : x) + '</span>').join('');
  v.innerHTML = '<div class="scr-in">' + hdr(p.title, 'Archivio', icb('settings', 'settings', 'Impostazioni')) +
    '<div class="sec">Personaggi</div><div>' + ch('persEdit', pers, x => x + (cnt[x] ? ' · ' + cnt[x] : '')) + '<span class="cp dim" data-a="itemAdd" data-k="pers">+ Aggiungi</span></div>' +
    '<div class="sec">Luoghi</div><div>' + ch('luoEdit', luo) + '<span class="cp dim" data-a="itemAdd" data-k="luo">+ Aggiungi</span></div>' +
    '<div class="sec">Glossario (il correttore lo ignora)</div><div>' + ch('glEdit', p.gl || []) + '<span class="cp dim" data-a="itemAdd" data-k="gl">+ Aggiungi</span></div>' +
    '<div class="sec">Correttore</div><div class="sr"><span>Italiano</span>' + sw(S.settings.it, 'lang', 'data-l="it"') + '</div><div class="sr"><span>Inglese</span>' + sw(S.settings.en, 'lang', 'data-l="en"') + '</div><div class="sm" id="spst" style="margin-top:6px"></div>' +
    '<div class="sm" style="margin-top:10px">Personaggi e luoghi si riempiono da soli mentre scrivi. Qui puoi aggiungerne altri o correggerli. Sigle e nomi propri non vengono mai segnati dal correttore.</div></div>';
  Spell.load();
};
const LISTK = { pers: ['Personaggio', 'pers'], luo: ['Luogo', 'luo'], gl: ['Parola del glossario', 'gl'] };
ACT.itemAdd = el => { const k = el.dataset.k; play('nav'); openForm('item', 'Aggiungi · ' + LISTK[k][0], fld('Nome', 'v', '', 'maxlength="40"'), { k, old: '' }); };
ACT.persEdit = el => itemEditOpen('pers', el.dataset.v);
ACT.luoEdit = el => itemEditOpen('luo', el.dataset.v);
ACT.glEdit = el => itemEditOpen('gl', el.dataset.v);
function itemEditOpen(k, v) {
  play('nav'); const p = P(); let n = 0;
  if (k === 'pers') n = p.lines.filter(l => l.t === 'pers' && baseName(l.x) === v).length;
  if (k === 'luo') n = p.lines.filter(l => l.t === 'scena' && String(l.x || '').toUpperCase().indexOf(v) > -1).length;
  const sub = k === 'pers' ? '<div class="sm" style="margin-bottom:10px">' + n + ' battute. Cambiando il nome cambia ovunque nel copione.</div>' : k === 'luo' ? '<div class="sm" style="margin-bottom:10px">Usato in ' + n + ' scene. Cambiando il nome cambia nelle intestazioni.</div>' : '';
  openForm('item', LISTK[k][0], sub + fld('Nome', 'v', v, 'maxlength="40"'), { k, old: v }, 'Salva', '<button type="button" class="btn danger" data-a="itemDel" data-k="' + k + '" data-v="' + esc(v) + '">' + ti('trash') + ' Elimina</button>');
}
FORM.item = (f, d) => {
  const p = P(), k = d.k, old = d.old, nv = val(f, 'v').trim(); if (!nv) { toast('Scrivi un nome'); return false; }
  const NV = k === 'gl' ? nv : nv.toUpperCase(); const arr = p[k] = p[k] || [];
  if (old) {
    const i = arr.indexOf(old); if (i > -1) arr[i] = NV;
    if (k === 'pers') p.lines.forEach(l => { if (l.t === 'pers' && baseName(l.x) === old) l.x = NV + String(l.x).slice(String(l.x).toUpperCase().indexOf(old) + old.length); });
    if (k === 'luo') p.lines.forEach(l => { if (l.t === 'scena') { const u = String(l.x || '').toUpperCase(), j = u.indexOf(old); if (j > -1) l.x = l.x.slice(0, j) + NV + l.x.slice(j + old.length); } });
    if (k === 'pers' || k === 'luo') { if (arr.indexOf(NV) < 0 && i < 0) arr.push(NV); }
  } else if (arr.indexOf(NV) < 0) arr.push(NV);
  touch(p); Spell.touch(); Editor.resetUndo();
};
ACT.itemDel = el => {
  const p = P(), k = el.dataset.k, v = el.dataset.v; const arr = p[k] || []; const i = arr.indexOf(v);
  if (i < 0) { toast(k === 'gl' ? 'Non presente' : 'Compare nel copione: per toglierlo cancella le righe che lo usano'); return; }
  arr.splice(i, 1); touch(p); Spell.touch(); play('off'); closeLayer(); setTimeout(repaint, 60);
};

/* ============ AUTOMATISMI ============ */
const AV = { open: null };
VIEW.auto = v => {
  let g = '', h = '';
  AUTO.forEach(r => {
    if (r[1] !== g) { g = r[1]; h += '<div class="sec">' + g + '</div>'; }
    const open = AV.open === r[0]; let det = '';
    if (open) {
      det = '<div class="sm" style="padding:0 0 10px">' + r[3] + '</div>';
      if (r[0] === 'contd') det += '<label>Testo da usare<input value="' + esc(S.auto.contd || "(CONT'D)") + '" data-i="contdT" maxlength="30"></label>';
      if (r[0] === 'more') det += '<label>Testo da usare<input value="' + esc(S.auto.more || '(MORE)') + '" data-i="moreT" maxlength="30"></label>';
      if (r[0] === 'tab') det += '<div class="fl2">Con Tab, una riga di tipo… diventa…</div>' + TYPES.map(t => '<div class="sr" style="padding:6px 0"><span>' + TNAME[t] + '</span><select class="fi" style="width:auto;margin:0" data-c="tabOrd" data-t="' + t + '">' + selOpts(TYPES.map(z => [z, TNAME[z]]), S.auto.tab[t]) + '</select></div>').join('');
    }
    h += '<div class="rw" data-a="autoOpen" data-id="' + r[0] + '"><div class="g"><div class="t1">' + r[2] + '</div></div>' + sw(on(r[0]), 'autoSw', 'data-id="' + r[0] + '"') + ti(open ? 'chevron-up' : 'chevron-down') + '</div>' + det;
  });
  h += '<div class="sec">Le mie regole</div>' + (S.auto.custom.map(r => '<div class="rw" data-a="ruleEdit" data-id="' + r.id + '"><div class="g"><div class="t1">' + TNAME[r.t] + ': ' + esc(r.trig) + ' → ' + esc(r.opts.join(' / ')) + '</div></div>' + sw(r.on, 'ruleSw', 'data-id="' + r.id + '"') + ti('chevron-right') + '</div>').join('') || '<div class="sm">Nessuna regola ancora.</div>') +
    '<div class="btns" style="margin-top:10px"><button class="btn" data-a="ruleNew">' + ti('plus') + ' Nuova regola</button></div>' +
    '<div class="sec">Elenchi modificabili</div>' +
    '<div class="rw" data-a="shotsOpen"><div class="g"><div class="t1">Inquadrature</div><div class="sm">' + S.shots.length + ' voci, con sigle e spiegazioni</div></div>' + ti('chevron-right') + '</div>' +
    [['trans', 'Transizioni'], ['times', 'Momenti del giorno'], ['intro', 'Prefissi di scena']].map(x => '<div class="rw" data-a="listOpen" data-k="' + x[0] + '"><div class="g"><div class="t1">' + x[1] + '</div><div class="sm">' + S[x[0]].length + ' voci</div></div>' + ti('chevron-right') + '</div>').join('');
  v.innerHTML = '<div class="scr-in">' + hdr('Regole che scrivono per te', 'Automatismi', icb('settings', 'settings', 'Impostazioni')) + h + '</div>';
};
ACT.autoOpen = (el, e) => { if (e.target.closest('.sw')) return; AV.open = AV.open === el.dataset.id ? null : el.dataset.id; play('tick'); render(true); };
ACT.autoSw = (el, e) => { e.stopPropagation(); const id = el.dataset.id; S.auto.on[id] = !on(id); save(); el.classList.toggle('on', on(id)); play(on(id) ? 'on' : 'off'); applyTheme(); if (id === 'page' || id === 'numer' || id === 'lnum' || id === 'contd') Editor.refresh && 0; };
INP.contdT = el => { S.auto.contd = el.value; save(); };
INP.moreT = el => { S.auto.more = el.value; save(); };
CHG.tabOrd = el => { S.auto.tab[el.dataset.t] = el.value; save(); play('tick'); };
ACT.ruleSw = (el, e) => { e.stopPropagation(); const r = S.auto.custom.find(x => x.id === el.dataset.id); r.on = !r.on; save(); el.classList.toggle('on', r.on); play(r.on ? 'on' : 'off'); };
function ruleForm(r) {
  return '<label>Tipo di riga<select name="t">' + selOpts(TYPES.map(t => [t, TNAME[t]]), r ? r.t : 'shot') + '</select></label>' + fld('Quando scrivo', 'trig', r ? r.trig : '', 'maxlength="12" placeholder="Es. M"') +
    '<label>Mostra queste scelte<input name="opts" value="' + esc(r ? r.opts.join(', ') : '') + '" placeholder="Es. M.S., M.C.U."></label><div class="sm" style="margin:-4px 0 10px">Separa le scelte con la virgola.</div>';
}
ACT.ruleNew = () => { play('nav'); openForm('rule', 'Nuova regola', ruleForm(null), { id: '' }); };
ACT.ruleEdit = el => { const r = S.auto.custom.find(x => x.id === el.dataset.id); if (!r) return; play('nav'); openForm('rule', 'Modifica regola', ruleForm(r), { id: r.id }, 'Salva', '<button type="button" class="btn danger" data-a="ruleDel" data-id="' + r.id + '">' + ti('trash') + ' Elimina</button>'); };
FORM.rule = (f, d) => {
  const trig = val(f, 'trig').trim(), opts = val(f, 'opts').split(',').map(x => x.trim()).filter(Boolean);
  if (!trig || !opts.length) { toast('Scrivi cosa digiti e almeno una scelta'); return false; }
  if (d.id) { const r = S.auto.custom.find(x => x.id === d.id); Object.assign(r, { t: val(f, 't'), trig, opts }); } else S.auto.custom.push({ id: uid(), on: true, t: val(f, 't'), trig, opts });
  save();
};
ACT.ruleDel = el => { S.auto.custom = S.auto.custom.filter(r => r.id !== el.dataset.id); save(); play('off'); closeLayer(); setTimeout(repaint, 60); };

/* ---- elenchi semplici ---- */
const LIST_INFO = { trans: ['Transizioni', 'Riconosciute e suggerite nelle righe di Transizione', DEF_TRANS], times: ['Momenti del giorno', 'Suggeriti dopo il trattino nelle scene', DEF_TIMES], intro: ['Prefissi di scena', 'Riconosciuti all’inizio di una riga per farla diventare Scena', DEF_INTRO] };
function listHtml(k) {
  const I = LIST_INFO[k];
  return pageHtml(hdr('Elenco', I[0], icb('listAdd', 'plus', 'Aggiungi', 'data-k="' + k + '"') + icb('close', 'x', 'Chiudi')) + '<div class="sm" style="margin-bottom:8px">' + I[1] + '</div>' +
    S[k].map((x, i) => '<div class="rw ro"><div class="g mono">' + esc(x) + '</div>' + mini('listDel', 'trash', 'Togli', 'data-k="' + k + '" data-i="' + i + '"') + '</div>').join('') +
    '<div class="btns" style="margin-top:14px"><button class="btn" data-a="listReset" data-k="' + k + '">' + ti('restore') + ' Ripristina predefiniti</button></div>');
}
ACT.listOpen = el => { const k = el.dataset.k; play('nav'); openLayer('page', () => listHtml(k)); };
ACT.listAdd = el => { play('nav'); openForm('listItem', 'Aggiungi', fld('Voce', 'v', '', 'maxlength="40"'), { k: el.dataset.k }); };
FORM.listItem = (f, d) => { const v = val(f, 'v').trim().toUpperCase(); if (!v) { toast('Scrivi la voce'); return false; } if (S[d.k].indexOf(v) < 0) S[d.k].push(v); save(); Spell.touch(); };
ACT.listDel = el => { S[el.dataset.k].splice(+el.dataset.i, 1); save(); play('off'); Spell.touch(); repaint(); };
ACT.listReset = el => { if (!confirm('Ripristinare l’elenco predefinito? Le tue voci andranno perse.')) return; S[el.dataset.k] = LIST_INFO[el.dataset.k][2].slice(); save(); repaint(); };

/* ============ INQUADRATURE ============ */
const SH = { q: '', lang: 'all', ins: false };
function shotMatch(s) {
  if (SH.lang === 'it' && s.g !== 'Italiano' && s.g !== 'Miei') return false; if (SH.lang === 'en' && s.g === 'Italiano') return false;
  const q = SH.q.trim().toUpperCase(); if (!q) return true;
  return s.n.toUpperCase().indexOf(q) > -1 || (s.a || '').toUpperCase().replace(/\./g, '').indexOf(q.replace(/\./g, '')) > -1 || (s.d || '').toUpperCase().indexOf(q) > -1;
}
function shotRows() {
  let g = '', h = ''; const dots = S.settings.dots;
  SHOT_GROUPS.forEach(gr => {
    const items = S.shots.filter(s => s.g === gr && shotMatch(s)); if (!items.length) return;
    h += '<div class="sec">' + gr + '</div>';
    items.forEach(s => { h += '<div class="rw" data-a="' + (SH.ins ? 'shotUse' : 'shotEdit') + '" data-id="' + s.id + '"><div class="ab">' + esc(Editor.shotText(s)) + '</div><div class="g"><div class="t1" style="font-size:15px">' + esc(s.n) + '</div>' + (s.d ? '<div class="sm">' + esc(s.d) + '</div>' : '') + '</div>' + (SH.ins ? mini('shotEdit', 'pencil', 'Modifica', 'data-id="' + s.id + '"') : ti('pencil')) + '</div>'; });
  });
  return h || '<div class="empty">Nessuna inquadratura trovata. Tocca + per aggiungerla.</div>';
}
function shotsHtml() {
  return pageHtml(hdr('Elenco', 'Inquadrature', icb('shotNew', 'plus', 'Aggiungi') + icb('close', 'x', 'Chiudi')) +
    '<div class="chips">' + [['all', 'Tutte'], ['en', 'Inglese'], ['it', 'Italiano']].map(x => chip('shotLang', SH.lang === x[0], x[1], 'data-l="' + x[0] + '"')).join('') + '</div>' +
    '<div class="sr" style="border:0;padding-top:0"><span>Sigle con i punti<small>M.C.U. oppure MCU</small></span>' + sw(S.settings.dots, 'shotDots') + '</div>' +
    '<input class="fi" id="shq" data-i="shq" placeholder="Cerca: close, MCU, primo piano…" value="' + esc(SH.q) + '" style="margin:0 0 4px">' +
    '<div id="shl">' + shotRows() + '</div>' +
    '<div class="btns" style="margin-top:16px"><button class="btn" data-a="shotReset">' + ti('restore') + ' Ripristina elenco predefinito</button></div>' +
    '<div class="sm" style="margin-top:12px">Elenco raccolto da guide didattiche e professionali (StudioBinder, script supervising, Grammatica filmica del Ministero dell’Istruzione). Le sigle variano da una fonte all’altra: puoi cambiarle, aggiungere le tue e scrivere una spiegazione per ognuna.</div>');
}
window.openShots = ins => { SH.ins = !!ins; SH.q = ''; play('nav'); const L = openLayer('page', shotsHtml); L.noRepaint = false; return L; };
ACT.shotsOpen = () => openShots(false);
INP.shq = el => { SH.q = el.value; const l = $('#shl'); if (l) l.innerHTML = shotRows(); };
ACT.shotLang = el => { SH.lang = el.dataset.l; play('tick'); LAY.forEach(paintLayer); };
ACT.shotDots = () => { S.settings.dots = !S.settings.dots; save(); play(S.settings.dots ? 'on' : 'off'); LAY.forEach(paintLayer); };
ACT.shotUse = (el, e) => { if (e.target.closest('.mini')) return; const s = S.shots.find(x => x.id === el.dataset.id); if (!s) return; const t = Editor.shotText(s); S.recent = [s.id].concat((S.recent || []).filter(i => i !== s.id)).slice(0, 12); save(); closeLayer(); setTimeout(() => { if (!Editor.insertShot(t)) toast('Tocca prima una riga'); }, 420); play('tick'); };
function shotBody(s) {
  return fld('Sigla (facoltativa)', 'a', s ? s.a : '', 'maxlength="14" placeholder="Es. M.C.U."') + fld('Nome', 'n', s ? s.n : '', 'maxlength="60" placeholder="Es. Medium close-up"') +
    '<label>Gruppo<select name="g">' + selOpts(SHOT_GROUPS.map(x => [x, x]), s ? s.g : 'Miei') + '</select></label>' +
    '<label>Spiegazione (facoltativa)<textarea name="d" placeholder="Una riga per ricordarti cos’è">' + esc(s ? s.d : '') + '</textarea></label>';
}
ACT.shotNew = () => { play('nav'); openForm('shot', 'Nuova inquadratura', shotBody(null), { id: '' }); };
ACT.shotEdit = (el, e) => { if (e) e.stopPropagation(); const s = S.shots.find(x => x.id === el.dataset.id); if (!s) return; play('nav'); openForm('shot', 'Modifica inquadratura', shotBody(s), { id: s.id }, 'Salva', '<button type="button" class="btn danger" data-a="shotDel" data-id="' + s.id + '">' + ti('trash') + ' Togli</button>'); };
FORM.shot = (f, d) => {
  const n = val(f, 'n').trim(), a = val(f, 'a').trim().toUpperCase(); if (!n && !a) { toast('Scrivi almeno il nome o la sigla'); return false; }
  const o = { a, n: n || a, g: val(f, 'g'), d: val(f, 'd').trim() };
  if (d.id) Object.assign(S.shots.find(x => x.id === d.id), o); else S.shots.push(Object.assign({ id: uid() }, o)); save(); Spell.touch();
};
ACT.shotDel = el => { S.shots = S.shots.filter(x => x.id !== el.dataset.id); S.recent = (S.recent || []).filter(i => i !== el.dataset.id); save(); play('off'); Spell.touch(); closeLayer(); setTimeout(repaint, 60); };
ACT.shotReset = () => {
  if (!confirm('Ripristinare l’elenco predefinito? Le tue modifiche alle voci originali andranno perse; le voci del gruppo "Miei" restano.')) return;
  S.shots = DEF_SHOTS.map(a => ({ id: uid(), g: a[0], a: a[1], n: a[2], d: a[3] })).concat(S.shots.filter(s => s.g === 'Miei')); S.recent = []; save(); Spell.touch(); play('tick'); LAY.forEach(paintLayer);
};
