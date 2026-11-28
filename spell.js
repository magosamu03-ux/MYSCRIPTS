'use strict';
/* MY SCRIPTS — correttore ortografico italiano e inglese.
   Usa i dizionari Hunspell caricati da internet la prima volta (poi restano nel telefono).
   Ignora: sigle in maiuscolo, nomi di personaggi e luoghi, inquadrature, transizioni, glossario del copione. */
const Spell = (() => {
  const NS = 'https://cdn.jsdelivr.net/npm/nspell@2/+esm';
  const DIC = lang => ['https://cdn.jsdelivr.net/gh/wooorm/dictionaries@main/dictionaries/' + lang + '/index.aff', 'https://cdn.jsdelivr.net/gh/wooorm/dictionaries@main/dictionaries/' + lang + '/index.dic'];
  const eng = {}, pend = {}; let nspell = null, warned = false, ig = null, igV = -1, ver = 0, session = new Set(), cache = new Map();
  const api = { state: 'off', mock: null };
  const words = s => String(s || '').toLowerCase().split(/[^\p{L}]+/u).filter(w => w.length >= 2);
  function status(st) { api.state = st; const b = document.getElementById('spst'); if (b) b.textContent = st === 'ready' ? '' : st === 'loading' ? 'Carico il correttore…' : st === 'error' ? 'Correttore non disponibile' : ''; }
  async function ensure(lang) {
    if (api.mock) return; if (eng[lang]) return; if (pend[lang]) return pend[lang];
    status('loading');
    pend[lang] = (async () => {
      try {
        if (!nspell) nspell = (await import(NS)).default;
        const u = DIC(lang), r = await Promise.all(u.map(x => fetch(x).then(q => { if (!q.ok) throw new Error(q.status); return q.text(); })));
        eng[lang] = nspell(r[0], r[1]); cache.clear(); ver++; status('ready'); api.refreshAll();
      } catch (e) { status('error'); if (!warned) { warned = true; toast('Correttore non disponibile: serve internet la prima volta'); } }
      delete pend[lang];
    })();
    return pend[lang];
  }
  api.load = () => { const s = S.settings; if (s.it) ensure('it'); if (s.en) ensure('en'); };
  const ignoreSet = () => {
    if (ig && igV === api.dirty) return ig; igV = api.dirty; ig = new Set(session);
    const p = P(); const add = a => a.forEach(x => words(x).forEach(w => ig.add(w)));
    add(p.gl || []); add(derivePers(p)); add(deriveLuo(p, S.intro)); add(S.times); add(S.trans); add(S.intro);
    S.shots.forEach(x => { add([x.a, x.n]); });
    return ig;
  };
  api.dirty = 0; api.touch = () => { api.dirty++; cache.clear(); };
  const engines = () => { const s = S.settings, a = []; if (api.mock) return [api.mock]; if (s.it && eng.it) a.push(eng.it); if (s.en && eng.en) a.push(eng.en); return a; };
  function okWord(w, start) {
    const E = engines(); if (!E.length) return true;
    w = w.replace(/’/g, "'");
    if (w.length < 2 || /^[\p{Lu}]{2,}$/u.test(w)) return true;
    const key = w + (start ? '1' : '0') + api.dirty + ':' + ver; if (cache.has(key)) return cache.get(key);
    let r;
    if (w.indexOf("'") > -1 || w.indexOf('-') > -1) { r = w.split(/['\-]/).filter(x => x.length > 2).every(x => okWord(x, false)); }
    else if (ignoreSet().has(w.toLowerCase())) r = true;
    else if (!start && /^\p{Lu}/u.test(w)) r = true;                 /* nomi propri a metà frase */
    else r = E.some(e => e.correct(w) || e.correct(w.toLowerCase()));
    cache.set(key, r); return r;
  }
  api.find = text => {
    const out = [], re = /[\p{L}][\p{L}'’\-]*/gu; let m;
    while ((m = re.exec(text))) {
      let w = m[0], s = m.index; const e0 = s + w.length;
      const start = /(^|[.!?…]\s+|["«“(¿¡]\s*)$/.test(text.slice(0, s));
      if (/['’\-]$/.test(w)) w = w.replace(/['’\-]+$/, '');
      if (!okWord(w, start)) out.push({ s, e: s + w.length, w });
      re.lastIndex = Math.max(re.lastIndex, e0);
    }
    return out;
  };
  api.suggest = w => { const E = engines(); const out = []; E.forEach(e => { try { e.suggest(w).forEach(x => { if (out.indexOf(x) < 0) out.push(x); }); } catch (x) { } }); return out.slice(0, 5); };
  api.ignoreWord = w => { session.add(w.toLowerCase()); api.touch(); };
  const CHECK_T = { az: 1, dial: 1, paren: 1 };
  function textNodes(el) { const a = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) a.push(n); return a; }
  api.refreshAll = () => {
    if (!window.CSS || !CSS.highlights || typeof Highlight === 'undefined') return;
    const doc = document.getElementById('doc'); if (!doc) { CSS.highlights.delete('spell'); return; }
    if (!engines().length) { CSS.highlights.delete('spell'); return; }
    const ranges = [];
    $$('.bl', doc).forEach(bl => {
      if (!CHECK_T[bl.dataset.t]) return; const tx = bl.querySelector('.tx'); if (!tx) return;
      textNodes(tx).forEach(n => { api.find(n.data).forEach(m => { const r = new Range(); r.setStart(n, m.s); r.setEnd(n, m.e); ranges.push(r); }); });
    });
    CSS.highlights.set('spell', new Highlight(...ranges));
  };
  let rt = null; api.soon = () => { clearTimeout(rt); rt = setTimeout(api.refreshAll, 500); };
  api.atCaret = tx => {
    const s = window.getSelection(); if (!s.rangeCount || !tx.contains(s.anchorNode) || s.anchorNode.nodeType !== 3) return null;
    const n = s.anchorNode, off = s.anchorOffset; const hit = api.find(n.data).find(m => off >= m.s && off <= m.e);
    return hit ? { node: n, s: hit.s, e: hit.e, w: hit.w } : null;
  };
  return api;
})();
