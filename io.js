'use strict';
/* MY SCRIPTS — importazione, esportazione, backup */
const FMT = [
  ['myscript', 'MY SCRIPTS (.myscript)', 'Mantiene tutto: formattazione, scene, archivio. Si riapre nell’app', 'file-code', 'myscript', 'application/json'],
  ['fountain', 'Fountain (.fountain)', 'Testo standard degli sceneggiatori, apribile da molti programmi', 'file-text', 'fountain', 'text/plain'],
  ['fdx', 'Final Draft (.fdx)', 'Per aprirlo in Final Draft e programmi compatibili', 'movie', 'fdx', 'application/xml'],
  ['pdf', 'PDF', 'Pagine pronte da stampare o inviare (Courier 12)', 'file-type-pdf', 'pdf', 'application/pdf'],
  ['txt', 'Testo semplice (.txt)', 'Impaginato come in stampa, senza formattazione', 'file-description', 'txt', 'text/plain']
];
const fname = (p, ext) => (String(p.title || 'copione').replace(/[\\/:*?"<>|]+/g, '').trim() || 'copione') + '.' + ext;
function download(name, text, mime) {
  const blob = new Blob([text], { type: mime + ';charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
function pickFile(accept, cb) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.style.display = 'none'; document.body.appendChild(i);
  i.addEventListener('change', () => { const f = i.files && i.files[0]; i.remove(); if (!f) return; const r = new FileReader(); r.onload = () => cb(String(r.result || ''), f.name); r.onerror = () => toast('Impossibile leggere il file'); r.readAsText(f); });
  i.click();
}

ACT.exportMenu = el => {
  const p = S.projects.find(x => x.id === el.dataset.id) || P(); play('nav');
  closeLayer();
  setTimeout(() => openLayer('sheet', () => sheetHtml('<div class="sh-h"><b>Esporta “' + esc(p.title) + '”</b>' + icb('close', 'x', 'Chiudi') + '</div>' +
    '<div class="sr"><span>Includi la numerazione<small>Numeri di scena e di riga nel margine sinistro (PDF e testo)</small></span>' + sw(!!(p.o && p.o.pnum), 'expNum', 'data-id="' + p.id + '"') + '</div>' +
    FMT.map(f => '<div class="rw" data-a="exportAs" data-id="' + p.id + '" data-k="' + f[0] + '"><div class="g"><div class="t1">' + f[1] + '</div><div class="sm">' + f[2] + '</div></div>' + ti(f[3]) + '</div>').join(''))).noRepaint = true, 420);
};
ACT.expNum = el => { const p = S.projects.find(x => x.id === el.dataset.id); if (!p) return; p.o = p.o || {}; p.o.pnum = !p.o.pnum; touch(p); saveNow(); el.classList.toggle('on', p.o.pnum); el.setAttribute('aria-checked', !!p.o.pnum); play(p.o.pnum ? 'on' : 'off'); };
ACT.exportAs = el => {
  const p = S.projects.find(x => x.id === el.dataset.id) || P(), k = el.dataset.k, f = FMT.find(x => x[0] === k); if (!f) return;
  saveNow(); play('on');
  try {
    if (k === 'pdf') { closeLayer(); setTimeout(() => printPdf(p), 450); return; }
    let t;
    if (k === 'myscript') t = toMyscript(p, { shots: S.shots, trans: S.trans, times: S.times, intro: S.intro });
    else if (k === 'fountain') t = toFountain(p);
    else if (k === 'fdx') t = toFDX(p);
    else t = toTXT(p);
    download(fname(p, f[4]), t, f[5]); toast('File creato: ' + fname(p, f[4])); closeLayer();
  } catch (e) { toast('Esportazione non riuscita'); }
};
function printPdf(p) {
  const o = OPTS(p), pg = paginate(p.lines, o), nums = numberLines(p.lines, o), A4 = o.paper !== 'Letter';
  const h = A4 ? '297mm' : '11in', w = A4 ? '210mm' : '8.5in';
  let html = '';
  if (p.title) html += '<div class="pp" style="height:' + h + ';width:' + w + '"><pre style="padding-top:3.5in;text-align:center;white-space:pre-wrap;font-size:18pt;line-height:24pt;font-weight:700">' + esc(String(p.title).toUpperCase()) + '</pre><pre style="text-align:center;white-space:pre-wrap;line-height:24pt;margin-top:.4in">' + esc(p.author ? 'di\n' + p.author : '') + '</pre></div>';
  pg.pages.forEach((rows, i) => {
    html += '<div class="pp" style="height:' + h + ';width:' + w + '">' + (i > 0 ? '<span class="pn" style="top:.5in">' + (i + 1) + '.</span>' : '') +
      '<pre style="padding:1in 0 0 ' + (o.pnum ? '0.8in' : '1.4in') + '">' + esc(pageText(rows, nums, { gutter: o.pnum })) + '</pre></div>';
  });
  const pa = $('#printArea'); pa.innerHTML = '<style>@page{size:' + (A4 ? 'A4' : 'letter') + ' portrait;margin:0}</style>' + html;
  toast('Scegli “Salva come PDF” come stampante');
  setTimeout(() => { try { window.print(); } catch (e) { } setTimeout(() => { pa.innerHTML = ''; }, 1500); }, 700);
}

/* ---------- Importazione ---------- */
ACT.importFile = () => {
  closeLayer();
  setTimeout(() => pickFile('.myscript,.fountain,.fdx,.txt,.json,.spmd,text/plain,application/json,application/xml,text/xml', (txt, name) => {
    try { importText(txt, name); } catch (e) { toast(e && e.message ? e.message : 'File non riconosciuto'); }
  }), 450);
};
function importText(txt, name) {
  const ext = (/\.([a-z0-9]+)$/i.exec(name) || [])[1] || '', e = ext.toLowerCase(), base = name.replace(/\.[^.]+$/, '');
  let p;
  if (e === 'myscript' || e === 'json' || /^\s*\{/.test(txt)) {
    const r = parseMyscript(txt); p = r.project; p.title = p.title || base;
    const x = r.extra;
    if (x && Array.isArray(x.shots)) {   /* aggiunge le inquadrature che mancano */
      const have = new Set(S.shots.map(s => shotKey(s.a) + '|' + String(s.n).toUpperCase()));
      x.shots.forEach(s => { const k = shotKey(s.a) + '|' + String(s.n).toUpperCase(); if (!have.has(k)) { S.shots.push({ id: uid(), g: s.g || 'Miei', a: s.a || '', n: s.n || '', d: s.d || '' }); have.add(k); } });
    }
  } else if (e === 'fdx' || /^\s*<\?xml|<FinalDraft/i.test(txt.slice(0, 300))) {
    const r = parseFDX(txt); p = newProject(base); p.lines = r.lines;
  } else {
    const r = parseFountain(txt, S.shots, S.trans); p = newProject(r.meta.title || base, r.meta.author || r.meta.authors || ''); p.lines = r.lines;
  }
  if (!p.lines.length) p.lines = [{ id: uid(), t: 'scena', x: '' }];
  if (!p.o) p.o = {}; if (!p.o.paper) p.o.paper = S.settings.paper;
  p.pers = derivePers(p); p.luo = deriveLuo(p, S.intro); p.upd = Date.now();
  S.projects.push(p); S.cur = p.id; saveNow(); V.tab = 'copioni'; render(false); toast('Importato: ' + p.title);
}

/* ---------- Backup completo ---------- */
ACT.backupExport = () => {
  saveNow(); S.settings.lastBackup = Date.now(); saveNow();
  download('my-scripts-backup-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify({ format: 'myscripts-backup', v: 1, data: S }), 'application/json');
  toast('Backup creato');
};
ACT.backupImport = () => pickFile('.json,application/json', txt => {
  try {
    const j = JSON.parse(txt); if (!j || j.format !== 'myscripts-backup' || !j.data || !Array.isArray(j.data.projects)) throw 0;
    if (!confirm('Sostituire tutti i dati attuali con quelli del backup?')) return;
    localStorage.setItem(KEY, JSON.stringify(j.data)); location.reload();
  } catch (e) { toast('Questo non è un backup di MY SCRIPTS'); }
});
