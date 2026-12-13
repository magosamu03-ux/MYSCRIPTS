/* MY SCRIPTS — motore: impaginazione, numerazione, import/export (funzioni pure) */
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const baseName = x => String(x || '').toUpperCase().replace(/\s*\(.*$/, '').trim();
const UPPER_T = { scena: 1, pers: 1, shot: 1, trans: 1 };

/* (CONT'D): lo stesso personaggio riparla dopo una riga di azione, nella stessa scena */
function cdMap(lines, on) {
  const m = {}; if (on === false) return m; let last = null, saw = false;
  lines.forEach(l => {
    if (l.t === 'scena' || l.t === 'trans') { last = null; saw = false; }
    else if (l.t === 'pers') { const b = baseName(l.x); if (b && last === b && saw) m[l.id] = true; last = b; saw = false; }
    else if (l.t === 'az' || l.t === 'shot') saw = true;
  });
  return m;
}
/* numeri: scene "1)", altre righe "1" (ricominciano a ogni scena se restart) */
function numberLines(lines, o) {
  const m = {}; let sc = 0, n = 0;
  lines.forEach(l => {
    if (l.t === 'scena') { sc++; if (o.numer !== false) m[l.id] = sc + ')'; if (o.restart !== false) n = 0; }
    else { n++; if (o.lnum !== false) m[l.id] = String(n); }
  });
  return m;
}
function wrap(text, w) {
  const out = []; const words = String(text == null ? '' : text).split(/\s+/).filter(Boolean); let cur = '';
  if (!words.length) return [''];
  words.forEach(wd => {
    while (wd.length > w) { if (cur) { out.push(cur); cur = ''; } out.push(wd.slice(0, w)); wd = wd.slice(w); }
    if (!cur) cur = wd; else if ((cur + ' ' + wd).length <= w) cur += ' ' + wd; else { out.push(cur); cur = wd; }
  });
  if (cur) out.push(cur); return out;
}
const PW = { scena: 60, az: 60, shot: 60, pers: 38, dial: 35, paren: 25, trans: 60 };
const PIND = { scena: 0, az: 0, shot: 0, pers: 22, dial: 10, paren: 16, trans: 0 };
const PBLANK = { scena: 2, az: 1, shot: 1, pers: 1, dial: 0, paren: 0, trans: 1 };
function rowsFor(l, cd, o) {
  const t = l.t, x = UPPER_T[t] ? String(l.x || '').toUpperCase() : String(l.x || '');
  let txt = x;
  if (t === 'pers' && cd) txt += ' ' + (o.contd || "(CONT'D)");
  if (t === 'paren' && txt && !/^\(/.test(txt)) txt = '(' + txt + (/\)$/.test(txt) ? '' : ')');
  let rows;
  if (t === 'trans') rows = [{ text: txt, ind: Math.max(0, 60 - txt.length) }];
  else rows = wrap(txt, PW[t] || 60).map(r => ({ text: r, ind: PIND[t] || 0 }));
  return { t, blank: PBLANK[t] || 0, rows };
}
function paginate(lines, o) {
  o = o || {}; const LPP = o.paper === 'Letter' ? 54 : 57, morOn = o.more !== false;
  const cd = cdMap(lines, o.cdOn), E = lines.map(l => rowsFor(l, cd[l.id], o));
  const pages = [[]], startPage = {}, splitAfter = {}; let n = 0;
  const keep = t => t === 'scena' || t === 'shot' || t === 'pers' || t === 'paren';
  const chain = (i, isNext) => {
    const e = E[i], own = (isNext && !keep(e.t)) ? Math.min(2, e.rows.length) : e.rows.length; let tot = e.blank + own;
    if (keep(e.t) && i + 1 < E.length) tot += chain(i + 1, true); return tot;
  };
  const cur = () => pages[pages.length - 1];
  const put = (rows, blank, id, mk) => {
    if (blank > 0 && n > 0) for (let b = 0; b < blank; b++) { cur().push({ k: 'b' }); n++; }
    if (startPage[id] === undefined && !mk) startPage[id] = pages.length - 1;
    rows.forEach((r, ix) => { cur().push({ k: mk || 't', text: r.text, ind: r.ind, id, first: ix === 0 && !mk }); n++; });
  };
  const newPage = () => { pages.push([]); n = 0; };
  const owner = i => { for (let j = i - 1; j >= 0; j--) { if (lines[j].t === 'pers') return baseName(lines[j].x); if (lines[j].t !== 'paren' && lines[j].t !== 'dial') break; } return null; };
  for (let i = 0; i < E.length; i++) {
    const e = E[i], id = lines[i].id; let rows = e.rows.slice(), first = true, guard = 0;
    while (rows.length && guard++ < 400) {
      const top = n === 0, blank = (top || !first) ? 0 : e.blank, avail = LPP - n, need = blank + rows.length;
      const chainNeed = first ? chain(i, false) - (top ? e.blank : 0) : need;
      if (top ? need <= avail : (need <= avail && chainNeed <= avail)) { put(rows, blank, id); break; }
      const isD = e.t === 'dial', canSplit = (e.t === 'az' || isD) && rows.length >= 4;
      let k = 0;
      if (canSplit) k = Math.min(rows.length - 2, avail - blank - (isD && morOn ? 1 : 0));
      if (top && k < 2) k = Math.max(1, avail - (isD && morOn ? 1 : 0));   /* elemento enorme: si spezza comunque */
      if (canSplit && k >= 2 || (top && !canSplit && rows.length > avail)) {
        k = Math.min(k, rows.length - 1); if (k < 1) k = 1;
        put(rows.slice(0, k), blank, id);
        if (isD && morOn) { cur().push({ k: 'more', text: o.moreText || '(MORE)', ind: PIND.dial, id }); n++; }
        splitAfter[id] = true; newPage(); rows = rows.slice(k); first = false;
        if (isD && morOn) { const nm = owner(i); if (nm) { const r = { text: nm + ' ' + (o.contd || "(CONT'D)"), ind: PIND.pers }; cur().push({ k: 'cont', text: r.text, ind: r.ind, id }); n++; } }
        continue;
      }
      newPage();
    }
  }
  return { pages, startPage, splitAfter, count: pages.length, lpp: LPP };
}
/* pagina → testo con rientri; gutter a sinistra per i numeri */
function pageText(rows, nums, o) {
  const G = (o && o.gutter) ? 6 : 0;
  return rows.map(r => {
    if (r.k === 'b') return '';
    let g = ''; if (G) { const nn = r.first && nums ? nums[r.id] : ''; g = (nn || '').padStart(G - 1) + ' '; }
    return g + ' '.repeat(r.ind || 0) + r.text;
  }).join('\n');
}
function toTXT(p) {
  const lines = p.lines, o = projOpts(p), pg = paginate(lines, o), nums = numberLines(lines, o);
  return (p.title ? p.title.toUpperCase() + (p.author ? '\n' + p.author : '') + '\n\n\n' : '') + pg.pages.map(pp => pageText(pp, nums, { gutter: o.pnum })).join('\n\n\n');
}
function projOpts(p) { const o = p.o || {}; return { paper: o.paper || 'A4', contd: o.contd || "(CONT'D)", moreText: o.more || '(MORE)', more: o.moreOn !== false, cdOn: o.cdOn !== false, numer: o.numer !== false, lnum: o.lnum !== false, restart: o.restart !== false, pnum: !!o.pnum }; }

/* ---------- Fountain ---------- */
const shotKey = a => String(a || '').toUpperCase().replace(/\./g, '').trim();
function shotSet(shots) { const s = new Set(); (shots || []).forEach(x => { if (x.a) s.add(shotKey(x.a)); }); return s; }
function toFountain(p) {
  const L = p.lines, out = [];
  if (p.title || p.author) { if (p.title) out.push('Title: ' + p.title); if (p.author) out.push('Author: ' + p.author); out.push(''); }
  const hasLow = s => /[a-zàèéìòù]/.test(s);
  L.forEach((l, i) => {
    const x = String(l.x || '').replace(/\n/g, ' '), u = x.toUpperCase();
    if (l.t === 'scena') { out.push(/^(INT|EXT|EST|INT\.?\/EXT|I\/E)[\. ]/i.test(x) ? u : '.' + u); out.push(''); }
    else if (l.t === 'az') { out.push((x === u && /[A-Z]/.test(x)) || /^[@!>.#=~\[]/.test(x) ? '!' + x : x); out.push(''); }
    else if (l.t === 'shot') { out.push('!' + u); out.push(''); }
    else if (l.t === 'trans') { out.push(/TO:$/.test(u) ? u : '> ' + u); out.push(''); }
    else if (l.t === 'pers') { out.push(hasLow(u) ? '@' + u : u); }
    else if (l.t === 'paren') { out.push(/^\(/.test(x) ? x : '(' + x + ')'); }
    else if (l.t === 'dial') { out.push(x); out.push(''); }
    if ((l.t === 'pers' || l.t === 'paren') && (!L[i + 1] || (L[i + 1].t !== 'dial' && L[i + 1].t !== 'paren'))) out.push('');
  });
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
function parseFountain(src, shots, transList) {
  let s = String(src || '').replace(/^﻿/, '').replace(/\r\n?/g, '\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\[\[[\s\S]*?\]\]/g, '');
  const out = [], meta = {}, SS = shotSet(shots), TR = new Set((transList || DEF_TRANS).map(x => x.toUpperCase()));
  const blocks = s.split(/\n[ \t]*\n/).map(b => b.split('\n').map(z => z.replace(/\s+$/, '')).filter((z, ix, a) => !(z === '' && false)));
  let bi = 0;
  if (blocks.length && /^(title|credit|author|authors|source|draft date|contact|copyright|notes)\s*:/i.test(blocks[0][0] || '')) {
    blocks[0].forEach(z => { const m = /^([A-Za-z ]+):\s*(.*)$/.exec(z); if (m) meta[m[1].toLowerCase().trim()] = m[2]; }); bi = 1;
  }
  const add = (t, x) => { x = String(x).trim(); if (x || t === 'az') out.push({ id: uid(), t, x }); };
  const isUp = z => /[A-Z]/.test(z.replace(/\(.*?\)/g, '')) && z.replace(/\(.*?\)/g, '') === z.replace(/\(.*?\)/g, '').toUpperCase();
  const shotLike = z => { const w = z.trim().split(/\s+/)[0]; return z === z.toUpperCase() && SS.has(shotKey(w)); };
  for (let b = bi; b < blocks.length; b++) {
    let ln = blocks[b].filter(z => z.trim() !== ''); if (!ln.length) continue;
    ln = ln.filter(z => !/^={3,}\s*$/.test(z.trim()) && !/^#+\s/.test(z.trim()));
    if (!ln.length) continue;
    const f = ln[0].trim();
    const head = /^\.[^.]/.test(f) ? f.slice(1) : (/^(INT|EXT|EST|INT\.?\/EXT|EXT\.?\/INT|I\/E)[\. ]/i.test(f) ? f : null);
    if (head !== null) { add('scena', head.replace(/\s*#[^#]+#\s*$/, '').toUpperCase()); if (ln.length > 1) add('az', ln.slice(1).join(' ')); continue; }
    if ((/^>/.test(f) && !/<$/.test(f)) || (ln.length === 1 && (/^[A-Z0-9 .'’\-]+TO:$/.test(f) || TR.has(f.toUpperCase())) && f === f.toUpperCase())) { add('trans', f.replace(/^>\s*/, '').toUpperCase()); continue; }
    if (/^@/.test(f) || (isUp(f) && ln.length > 1 && !/^!/.test(f))) {
      add('pers', f.replace(/^@/, '').toUpperCase()); let buf = [];
      const flush = () => { if (buf.length) { add('dial', buf.join(' ')); buf = []; } };
      ln.slice(1).forEach(z => { const q = z.trim(); if (/^\(.*\)$/.test(q)) { flush(); add('paren', q); } else buf.push(q); });
      flush(); continue;
    }
    let txt = ln.join(' ').trim(); const forced = /^!/.test(txt); if (forced) txt = txt.slice(1);
    if (/^>.*<$/.test(txt)) txt = txt.replace(/^>\s*|\s*<$/g, '');
    if (ln.length === 1 && shotLike(txt)) add('shot', txt.toUpperCase()); else add('az', txt);
  }
  return { lines: out, meta };
}
/* ---------- Final Draft (.fdx) ---------- */
const FDX_T = { scena: 'Scene Heading', az: 'Action', pers: 'Character', dial: 'Dialogue', paren: 'Parenthetical', trans: 'Transition', shot: 'Shot' };
const xe = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
function toFDX(p) {
  const body = p.lines.map(l => {
    const x = UPPER_T[l.t] ? String(l.x || '').toUpperCase() : String(l.x || '');
    return '    <Paragraph Type="' + FDX_T[l.t] + '"><Text>' + xe(x) + '</Text></Paragraph>';
  }).join('\n');
  return '<?xml version="1.0" encoding="UTF-8" standalone="no" ?>\n<FinalDraft DocumentType="Script" Template="No" Version="1">\n  <Content>\n' + body + '\n  </Content>\n</FinalDraft>\n';
}
function parseFDX(xml) {
  const doc = new DOMParser().parseFromString(String(xml), 'text/xml');
  if (doc.querySelector('parsererror')) throw new Error('File FDX non valido');
  const rev = {}; Object.keys(FDX_T).forEach(k => rev[FDX_T[k]] = k);
  const content = doc.querySelector('Content') || doc, out = [];
  content.querySelectorAll(':scope > Paragraph').forEach(pg => {
    const t = rev[pg.getAttribute('Type')] || 'az'; const x = Array.from(pg.querySelectorAll('Text')).map(n => n.textContent).join('').trim();
    if (x || t === 'az') out.push({ id: uid(), t, x });
  });
  return { lines: out, meta: {} };
}
/* ---------- .myscript ---------- */
function toMyscript(p, extra) { return JSON.stringify({ format: 'myscript', v: 1, project: p, extra: extra || null }, null, 1); }
function parseMyscript(txt) {
  const j = JSON.parse(txt); if (!j || j.format !== 'myscript' || !j.project || !Array.isArray(j.project.lines)) throw new Error('File .myscript non valido');
  const p = j.project; p.id = uid(); p.lines.forEach(l => { l.id = l.id || uid(); }); return { project: p, extra: j.extra };
}
function newProject(title, author) { return { id: uid(), title: title || 'Nuovo copione', author: author || '', created: Date.now(), upd: Date.now(), lines: [{ id: uid(), t: 'scena', x: '' }], pers: [], luo: [], gl: [], sc: {}, o: {} }; }
function derivePers(p) { const s = new Set(p.pers || []); (p.lines || []).forEach(l => { if (l.t === 'pers') { const b = baseName(l.x); if (b) s.add(b); } }); return Array.from(s); }
function deriveLuo(p, intro) {
  const s = new Set(p.luo || []), re = new RegExp('^(' + (intro || DEF_INTRO).map(z => z.replace(/\.$/, '').replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&')).sort((a, b) => b.length - a.length).join('|') + ')\\.?(\\s+|$)[-–]?\\s*', 'i');
  (p.lines || []).forEach(l => { if (l.t === 'scena') { let x = String(l.x || '').toUpperCase().replace(re, ''); x = x.replace(/\s+-\s+.*$/, '').trim(); if (x) s.add(x); } });
  return Array.from(s);
}
function sceneList(p) {
  const out = []; let cur = null; p.lines.forEach((l, i) => { if (l.t === 'scena') { cur = { id: l.id, i, x: l.x, n: out.length + 1, count: 0 }; out.push(cur); } else if (cur) cur.count++; });
  return out;
}
if (typeof module !== 'undefined') module.exports = { uid, esc, baseName, cdMap, numberLines, wrap, paginate, pageText, toTXT, projOpts, toFountain, parseFountain, toFDX, parseFDX, toMyscript, parseMyscript, newProject, derivePers, deriveLuo, sceneList, shotKey };
