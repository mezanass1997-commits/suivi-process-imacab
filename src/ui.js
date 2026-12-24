/* ===== base locale (IndexedDB), petits outils d'interface ===== */
/* en ligne si la configuration Firebase est remplie ; sinon tout reste dans ce navigateur */
const ONLINE = !!(window.SP_CONFIG && window.SP_CONFIG.firebase && window.SP_CONFIG.firebase.apiKey && window.FB);
const lib = n => window[n] ? Promise.resolve() : new Promise((ok, ko) => { const s = document.createElement('script'); s.src = (window.SP_LIBS || {})[n]; s.onload = ok; s.onerror = () => { s.remove(); ko(new Error('pas de connexion pour charger l’outil de rapport')); }; document.head.append(s); });
const $ = s => document.querySelector(s);
/* h('div.panel', {onclick}, ...enfants) : les textes passent toujours en texte, jamais en HTML */
function h(tag, a, ...kids) {
  const [t, ...cl] = tag.split('.'), e = document.createElement(t || 'div'); if (cl.length) e.className = cl.join(' ');
  if (a != null && (a instanceof Node || typeof a !== 'object' || Array.isArray(a))) { kids.unshift(a); a = null; }
  Object.entries(a || {}).forEach(([k, v]) => { if (v == null || v === false) return; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'value' || k === 'checked' || k === 'selected') e[k] = v; else if (k === 'cls') e.className += ' ' + v; else e.setAttribute(k, v === true ? '' : v); });
  const put = k => { if (k == null || k === false || k === '') return; if (Array.isArray(k)) k.forEach(put); else e.append(k instanceof Node ? k : String(k)); }; put(kids); return e;
}
/* remplace le contenu d'un élément ; accepte des listes imbriquées */
const fill = (el, ...k) => el.replaceChildren(...k.flat(Infinity).filter(x => x != null && x !== false && x !== ''));
/* réglages propres à cet appareil (jamais envoyés) : dernière sauvegarde, dernier envoi reçu, photos à envoyer */
let LOC = { k: 'loc', chg: 0, lastBk: '', s: 0, ph: [], me: null, nom: '' };
const cop = o => JSON.parse(JSON.stringify(o));
const DB = {
  db: null, recs: new Map(), out: new Map(), syn: new Map(), hist: new Map(),
  open() { return new Promise((ok, ko) => { const r = indexedDB.open('suivi-process-imacab', 2); r.onupgradeneeded = () => { const d = r.result, S = (n, k) => d.objectStoreNames.contains(n) || d.createObjectStore(n, { keyPath: k }); S('recs', 'id'); S('photos', 'id'); S('out', 'id'); S('loc', 'k'); }; r.onsuccess = () => { DB.db = r.result; DB.db.onversionchange = () => DB.db.close(); ok(); }; r.onerror = () => ko(r.error); r.onblocked = () => ko(new Error('ferme les autres onglets de l’application')); }); },
  tx(st, mode, f) { return new Promise((ok, ko) => { const t = DB.db.transaction(st, mode); let out; f(Array.isArray(st) ? st.map(s => t.objectStore(s)) : t.objectStore(st), v => { out = v; }); t.oncomplete = () => ok(out); t.onerror = t.onabort = () => ko(t.error); }); },
  async load() {
    const R = await DB.tx(['recs', 'out', 'loc'], 'readonly', ([a, b, c], set) => { const o = {}; set(o); a.getAll().onsuccess = e => { o.r = e.target.result; }; b.getAll().onsuccess = e => { o.o = e.target.result; }; c.get('loc').onsuccess = e => { o.l = e.target.result; }; });
    DB.recs = new Map(R.r.map(r => [r.id, r])); DB.out = new Map(R.o.map(x => [x.id, x])); DB.syn = new Map(); if (R.l) LOC = { ...LOC, ...R.l };
    if (ONLINE) DB.recs.forEach(r => { if (!DB.out.has(r.id)) DB.syn.set(r.id, JSON.stringify(r)); });
  },
  loc() { return DB.tx('loc', 'readwrite', s => s.put(cop(LOC))); },
  all(t) { const L = []; DB.recs.forEach(r => { if (r.t !== 'del' && (!t || r.t === t)) L.push(r); }); return L; },
  get(id) { const r = DB.recs.get(id); return r && r.t !== 'del' ? r : undefined; },
  /* enregistre ici d'abord, puis envoie : rien ne se perd sans réseau */
  async save(r) {
    const cur = DB.recs.get(r.id); if (cur && cur !== r && r.up && cur.up !== r.up) { const b = DB.hist.get(r.id + '|' + r.up); r = merge3(b ? JSON.parse(b) : null, r, cop(cur)); }
    const now = new Date().toISOString(); r.up = now + (ONLINE ? '~' + Math.random().toString(36).slice(2, 6) : ''); r.cr = r.cr || now; if (NET.me) { r.ub = NET.me.nom; r.cb = r.cb || NET.me.nom; }
    DB.recs.set(r.id, r); status('Enregistrement…'); const c = cop(r), nw = ONLINE && !DB.out.has(r.id) ? { id: r.id, b: DB.syn.get(r.id) || null } : null; if (nw) DB.out.set(r.id, nw);
    try { await DB.tx(['recs', 'out'], 'readwrite', ([s, o]) => { s.put(c); nw && o.put(nw); }); } catch (e) { status('NON enregistré'); toast('Non enregistré : ' + (e && e.message || e), 1); throw e; }
    if (r.t !== 'cfg') { LOC.chg = (LOC.chg || 0) + 1; await DB.loc(); } status(); chan && chan.postMessage(1); NET.push(); return r;
  },
  async del(r) { await DB.save({ id: r.id, t: 'del', cr: r.cr, up: (DB.recs.get(r.id) || r).up }); },
  /* plusieurs fiches d'un coup (import) */
  async bulk(L) { const O = []; L.forEach(r => { DB.recs.set(r.id, r); if (ONLINE && !DB.out.has(r.id)) { const x = { id: r.id, b: DB.syn.get(r.id) || null }; DB.out.set(r.id, x); O.push(x); } }); await DB.tx(['recs', 'out'], 'readwrite', ([s, o]) => { L.forEach(r => s.put(cop(r))); O.forEach(x => o.put(x)); }); NET.push(); },
  async photo(id) { const p = await DB.tx('photos', 'readonly', (s, set) => { s.get(id).onsuccess = e => set(e.target.result); }); return p || NET.photo(id); },
  async putPhotos(L, recu) { await DB.tx('photos', 'readwrite', s => L.forEach(p => s.put(p))); if (ONLINE && !recu) { LOC.ph = [...new Set([...(LOC.ph || []), ...L.map(p => p.id)])]; await DB.loc(); } }
};
const chan = 'BroadcastChannel' in window ? new BroadcastChannel('suivi-process-imacab') : null;
const cfg = () => { let c = DB.recs.get('settings'); if (!c || c.t !== 'cfg') { c = JSON.parse(JSON.stringify(DEF_CFG)); DB.recs.set('settings', c); } Object.keys(DEF_CFG).forEach(k => { if (c[k] === undefined) c[k] = JSON.parse(JSON.stringify(DEF_CFG[k])); }); return c; };
function status(t) {
  const b = $('#bkGo'), n = LOC.chg || 0, j = LOC.lastBk ? Math.floor((Date.now() - new Date(LOC.lastBk)) / 864e5) : null, e = $('#saveSt');
  if (ONLINE) { const s = NET.etat(); e.textContent = t && !s.k ? t : s.t; e.dataset.k = s.k || ''; b.hidden = true; return; }
  e.textContent = t || (DB.all().length > 1 ? 'Enregistré · ' + (LOC.lastBk ? 'sauvegarde ' + (j ? 'il y a ' + j + ' j' : "aujourd'hui") : 'jamais sauvegardé') : 'Prêt');
  b.classList.toggle('due', n > 0 && (j == null ? n > 15 : j >= 3)); b.title = n ? plur(n, 'modification') + ' depuis la dernière sauvegarde' : 'Tout est sauvegardé';
}
let tT; function toast(t, bad) { const b = $('#toast'); b.textContent = t; b.className = 'toast' + (bad ? ' bad' : ''); b.hidden = false; clearTimeout(tT); tT = setTimeout(() => { b.hidden = true; }, bad ? 6000 : 2600); }

/* ---- dialogue : ne se ferme jamais en perdant une saisie sans prévenir ---- */
let ecrit = false; const garde = () => !ecrit || confirm('Tu as écrit des informations pas encore enregistrées. Fermer quand même ?'), fermer = () => { if (garde()) { ecrit = false; $('#dlg').close(); } };
['input', 'change'].forEach(t => $('#dlg').addEventListener(t, () => { ecrit = true; })); $('#dlg').addEventListener('cancel', e => { e.preventDefault(); fermer(); }); addEventListener('beforeunload', e => { if (ecrit && $('#dlg').open) e.preventDefault(); });
function dialog(title, body, foot, cls) {
  const d = $('#dlg'); d.className = cls || ''; d.replaceChildren(h('div.dh', h('h2', title), h('button.sm', { type: 'button', onclick: fermer }, 'Fermer')), h('div.db', body), foot ? h('div.df_', foot) : '');
  ecrit = false; if (!d.open) d.showModal(); const f = d.querySelector('.db input:not([type=checkbox]):not([type=radio]),.db select'); f && f.focus(); return d;
}
const closeD = () => { ecrit = false; $('#dlg').close(); };
function ask(t, yes, f) { dialog(t, h('p', 'Cette action ne peut pas être annulée.'), [h('button.pri', { type: 'button', onclick: () => { closeD(); f(); } }, yes), h('button', { type: 'button', onclick: closeD }, 'Non, garder')]); }

/* ---- champs reliés à un objet : écrit dans o[k] puis appelle ch() ---- */
/* un groupe de boutons ne va pas dans un <label> : un clic à côté changerait la réponse */
const F = (l, el, cls) => el.classList.contains('chips') ? h('div.f', { cls, role: 'group', 'aria-label': l }, l, el) : h('label.f', { cls }, l, el);
/* même bobine, même écriture : 'dxd21' devient 'DXD 021' si elle est déjà connue ainsi */
const CAN = new Map(), bobN = v => CAN.get(keyB(v)) || normB(v);
function inp(o, k, ch, a) { return h('input', { value: o[k] ?? '', autocomplete: 'off', ...a, onchange: e => { o[k] = e.target.value.trim(); ch && ch(e); } }); }
function dte(o, k, ch) { return h('input', { type: 'date', value: o[k] || '', onchange: e => { o[k] = e.target.value; ch && ch(e); } }); }
function bobI(o, k, ch, a) { return h('input', { value: o[k] || '', list: 'dl-bob', autocomplete: 'off', spellcheck: 'false', ...a, onchange: e => { o[k] = e.target.value = bobN(e.target.value); ch && ch(e); } }); }
function metI(o, k, ch, a) { return h('input', { value: o[k] == null ? '' : nf(o[k]), inputmode: 'decimal', placeholder: 'm', autocomplete: 'off', ...a, onchange: e => { const v = parseM(e.target.value), bad = Number.isNaN(v); e.target.classList.toggle('bad', bad); if (bad) { toast('Métrage non lu : écris par exemple 4200 ou 4,2 km', 1); return; } o[k] = v; e.target.value = v == null ? '' : nf(v); ch && ch(e); } }); }
function intI(o, k, ch, a) { return h('input', { value: o[k] ?? '', inputmode: 'numeric', autocomplete: 'off', ...a, onchange: e => { const s = e.target.value.replace(/\s/g, ''), bad = s !== '' && !/^\d+([.,]\d+)?$/.test(s); e.target.classList.toggle('bad', bad); if (bad) return toast('Écris un nombre', 1); o[k] = s === '' ? null : +s.replace(',', '.'); ch && ch(e); } }); }
function sel(o, k, opts, ch, a) { const L = opts.map(x => Array.isArray(x) ? x : [x, x]); if (o[k] && !L.some(x => x[0] === o[k])) L.push([o[k], o[k]]); return h('select', { ...a, onchange: e => { o[k] = e.target.value; ch && ch(e); } }, L.map(([v, l]) => h('option', { value: v, selected: v === (o[k] ?? '') }, l))); }
function area(o, k, ch, a) { return h('textarea', { ...a, onchange: e => { o[k] = e.target.value.trim(); ch && ch(e); } }, o[k] || ''); }
let rn = 0; function radio(o, k, opts, ch) { const n = 'r' + ++rn; return h('div.chips', opts.map(x => Array.isArray(x) ? x : [x, x]).map(([v, l]) => h('label.chip', h('input', { type: 'radio', name: n, checked: o[k] === v, onchange: e => { o[k] = v; ch && ch(e); } }), h('span', l)))); }
function multi(o, k, opts, ch) { return h('div.chips', opts.map(x => Array.isArray(x) ? x : [x, x]).map(([v, l]) => h('label.chip', h('input', { type: 'checkbox', checked: (o[k] || []).includes(v), onchange: e => { o[k] = e.target.checked ? [...(o[k] || []), v].sort() : o[k].filter(z => z !== v); ch && ch(e); } }), h('span', l)))); }
const seg = (opts, cur, f) => h('div.seg', opts.map(([v, l]) => h('button', { type: 'button', 'aria-pressed': String(v === cur), onclick: () => f(v) }, l)));
const bdg = (t, c) => h('span.bd', { cls: c || '' }, t);
const stB = s => s === 'Conforme' || s === 'Soldé' ? bdg('✓ ' + s, 'g') : s === 'À traiter' || s === 'Traitement en cours' ? bdg('● ' + s, 'r') : s === 'En cours' ? bdg(s, 'b') : bdg(s || 'Statut à renseigner', s ? '' : 'a');
const table = (head, rows, cls) => { rows.forEach(r => { let i = [...r.children].reduce((a, c) => a + (c.colSpan || 1), 0) < head.length ? 1 : 0; [...r.children].forEach(c => { c.dataset.l = (head[i] || '').replace(/^#/, ''); if (c.textContent.length > 26 || c.querySelector('select,input,button') || i === 0) c.classList.add('lg'); i += c.colSpan || 1; }); }); return tableau(head, rows, cls); };
const tableau = (head, rows, cls) => h('div.scroll.st', h('table', { cls: cls || '' }, h('thead', h('tr', head.map(x => h('th', { cls: x[0] === '#' ? 'n' : '' }, x.replace(/^#/, ''))))), h('tbody', rows)));

/* ---- photos ---- */
function zoom(src, alt) { const d = h('dialog.img', { 'aria-label': alt }, h('img', { src, alt, title: 'Cliquer pour fermer' })); d.onclick = () => d.close(); d.onclose = () => d.remove(); document.body.append(d); d.showModal(); }
const pcache = new Map();
async function pimg(id) { if (!pcache.get(id)) { const p = await DB.photo(id); pcache.set(id, p && /^data:image\/(jpeg|png|webp);base64,/.test(p.d) ? p.d : ''); } return pcache.get(id); }
/* photo assez petite pour la base (moins de 700 Ko) */
function photoJpg(c) { let q = .8, d; do { d = c.toDataURL('image/jpeg', q); q -= .15; } while (d.length > 7e5 && q > .2); return d; }
function resize(file) { return new Promise((ok, ko) => { const u = URL.createObjectURL(file), i = new Image(); i.onload = () => { const s = Math.min(1, 1500 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * s); c.height = Math.round(i.height * s); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok({ id: uid('ph'), w: c.width, h: c.height, d: photoJpg(c) }); }; i.onerror = () => { URL.revokeObjectURL(u); ko(new Error('image non lue')); }; i.src = u; }); }
let pasteTo = null;
async function addPhotos(files, o, kind, ch, redraw) { const im = [...files].filter(f => f.type.startsWith('image/')); if (!im.length) return toast('Choisis une image (JPG ou PNG)', 1); for (const f of im) { try { const p = await resize(f); await DB.putPhotos([p]); pcache.set(p.id, p.d); (o.photos = o.photos || []).push({ id: p.id, k: kind }); } catch (e) { toast('Photo non ajoutée : ' + e.message, 1); return; } } await ch(); redraw(); toast(plur(im.length, 'photo') + (im.length > 1 ? ' ajoutées' : ' ajoutée')); }
function photosBox(o, ch, kinds) {
  const box = h('div'), K = kinds || KPH, add = f => addPhotos(f, o, K[0], ch, draw);
  function draw() {
    const drop = h('label.drop', h('input', { type: 'file', accept: 'image/*', multiple: true, onchange: e => add(e.target.files) }), 'Ajouter des photos : clique ici, glisse-les, ou colle avec Ctrl+V');
    drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('on'); }); drop.addEventListener('dragleave', () => drop.classList.remove('on')); drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('on'); add(e.dataTransfer.files); });
    box.replaceChildren(h('div.phs', { style: (o.photos || []).length ? 'margin-bottom:10px' : '' }, (o.photos || []).map(p => { const im = h('img', { alt: 'Photo ' + p.k, loading: 'lazy' }); pimg(p.id).then(d => { if (d) im.src = d; else im.replaceWith(h('div.empty', ONLINE && !navigator.onLine ? 'photo pas encore téléchargée (hors connexion)' : 'photo absente')); }); im.onclick = () => zoom(im.src, 'Photo ' + p.k);
      return h('div.ph', im, h('button.x', { type: 'button', title: 'Retirer la photo', 'aria-label': 'Retirer la photo', onclick: async () => { o.photos = o.photos.filter(x => x !== p); await ch(); draw(); } }, '×'), sel(p, 'k', K, ch, { 'aria-label': 'Type de photo' })); })), drop);
  }
  draw(); pasteTo = add; return box;
}
document.addEventListener('paste', e => { const f = [...(e.clipboardData || {}).files || []]; if (f.length && pasteTo && document.contains($('.drop'))) { e.preventDefault(); pasteTo(f); } });

/* suggestions : bobines, opérateurs, responsables déjà écrits */
function lists() {
  const B = new Set(), O = new Set(cfg().ops), R = new Set(cfg().resp), N = {}, b = x => { if (!x) return; B.add(x); N[x] = (N[x] || 0) + 1; };
  DB.all('clq').forEach(r => { [r.iso.b1, r.iso.b2, r.iso.b3, r.ass.bob, r.arm.bob, r.gai.bob].forEach(b); [r.ass, r.arm, r.gai, ...r.trt].forEach(s => s.op && s.op.split(/\s*\/\s*/).forEach(x => O.add(x))); outs(r).forEach(o => b(o.b)); });
  DB.all('op').forEach(o => { if (o.etape !== 'DEV') o.rec.forEach(x => b(x.b)); if (o.op) O.add(o.op); }); DB.all('act').forEach(a => a.qui.forEach(x => R.add(x)));
  const L = (id, S) => fill($(id), [...S].sort().map(v => h('option', { value: v }))); CAN.clear(); Object.keys(N).sort((x, y) => N[x] - N[y]).forEach(x => CAN.set(keyB(x), x)); L('#dl-bob', B); L('#dl-ops', O); L('#dl-resp', R); return { O, R };
}
