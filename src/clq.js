/* ===== claquages XDV : liste, dossier, KPI au 100 km, actions ===== */
const view = (...k) => fill($('#view'), ...k.flat(Infinity).filter(Boolean));
const go = x => { location.hash = x; };
const clqL = r => r.no + ' · ' + secL(r.sec) + ' · ' + (claq(r).bob || 'bobine ?');

function nouveauClq() {
  const r = newClq({ sec: '35' }), err = h('p.err'), c = cfg(), mac = h('div');
  const s = () => claq(r), box = h('div');
  const draw = () => fill(box, h('div.fs',
    F('Date du claquage', dte(r, 'date')), F('Machine', sel(s(), 'machine', ['', ...(r.etape === 'GAI' ? c.mGai : c.mArm)])), F('Opérateur', inp(s(), 'op', e => { s().op = e.target.value = e.target.value.toUpperCase(); }, { list: 'dl-ops' })),
    F('Bobine claquée', bobI(s(), 'bob', null, { placeholder: 'ex : DXD 002' })), F('Métrage', metI(s(), 'm', null, { placeholder: 'ex : 4200' })), F('Bout de la bobine', sel(r, 'pos', [['', '—'], ['INT', 'Intérieur'], ['EXT', 'Extérieur']]))));
  draw();
  const save = async () => {
    err.textContent = ''; if (!r.date || !s().bob) { err.textContent = 'Écris au moins la date et la bobine claquée.'; return; }
    const dup = DB.all('clq').find(x => x.date === r.date && x.sec === r.sec && x.etape === r.etape && keyB(claq(x).bob) === keyB(s().bob));
    if (dup && !err.dataset.ok) { err.dataset.ok = 1; err.textContent = `Attention : ${dup.no} a déjà cette bobine le même jour. Clique encore sur « Ouvrir le dossier » pour créer quand même.`; return; }
    s().date = r.date; r.id = uid('clq'); r.no = nextNo(DB.all('clq'), r.date.slice(0, 4)); if (r.sec === '95') r.iso.machine = '';
    await DB.save(r); closeD(); go('#claquages/' + r.id); toast('Dossier ' + r.no + ' créé');
  };
  lists();
  dialog('Nouveau claquage', [h('div', h('h3', 'Section'), radio(r, 'sec', SECS.map(x => [x.k, x.l]))), h('div', h('h3', 'Trouvé après'), radio(r, 'etape', [['ARM', 'Armure'], ['GAI', 'Gainage']], () => { const o = r.etape === 'GAI' ? r.arm : r.gai, n = s(); if (o.bob && !n.bob) { Object.assign(n, o, { machine: '' }); Object.assign(o, step0()); } draw(); })), box,
    h('p.mut small', 'Le reste (phases, assemblage, traitements, cause, photos, actions) se complète dans le dossier, tout de suite ou plus tard.'), err],
    [h('button.pri', { type: 'button', onclick: save }, 'Ouvrir le dossier')]);
}

/* ---------- liste ---------- */
const clqF = { an: '', sec: '', et: '', st: '', ca: '', q: '' };
function pageClaquages(id) {
  if (id === 'kpi') return pageKpi(); if (id) return dossier(id);
  const c = clqF, tb = h('div'), ans = [...new Set(DB.all('clq').map(r => moisDe(r).slice(0, 4)))].sort().reverse();
  const per = [['', 'Toutes les dates'], ...ans.flatMap(a => [[a, 'Année ' + a], ...moisDeLan(a).filter(m => DB.all('clq').some(r => moisDe(r) === m)).reverse().map(m => [m, fmo(m)])])];
  const draw = () => {
    const q = keyB(c.q), L = DB.all('clq').filter(r => inPer(moisDe(r), c.an) && (!c.sec || r.sec === c.sec || secG(r.sec) === c.sec) && (!c.et || r.etape === c.et) && (!c.st || (c.st === 'open' ? open_(r).length : c.st === 'nc' ? !r.causeCat : etatClq(r) === c.st)) && (!c.ca || (r.causeCat || '') === c.ca) &&
      (!q || r.no.includes(c.q.toUpperCase()) || [claq(r).bob, r.iso.b1, r.iso.b2, r.iso.b3, r.ass.bob, r.arm.bob, r.gai.bob, ...outs(r).map(o => o.b)].some(b => keyB(b).includes(q)) || (r.cause + ' ' + r.obs).toLowerCase().includes(c.q.toLowerCase())))
      .sort((a, b) => (b.date || b.mois + '-00').localeCompare(a.date || a.mois + '-00') || b.no.localeCompare(a.no));
    fill(tb, h('p.mut', plur(L.length, 'claquage')), L.length ? table(['Dossier', 'Date', 'Section', 'Après', 'Machine', 'Bobine', '#Métrage', 'Cause', '#Traitements', 'État', 'Reste à compléter'], L.map(r => { const s = claq(r), m = manque(r); return h('tr.go', { onclick: e => { if (e.target.closest('a')) return; go('#claquages/' + r.id); } },
      h('td.nw', h('a', { href: '#claquages/' + r.id }, r.no)), h('td.nw', fd(r.date || r.mois)), h('td.nw', secL(r.sec)), h('td', ETC[r.etape]), h('td.nw', s.machine), h('td.nw', h('b', s.bob), r.pos ? h('span.sub', r.pos === 'INT' ? 'bout intérieur' : 'bout extérieur') : ''), h('td.n', fm(s.m)), h('td', r.causeCat || h('span.mut', '—')), h('td.n', nbTrt(r) || '—'), h('td', stB(etatClq(r))), h('td.small.mut', m.length ? m.join(', ') : 'complet')); }), 'big') : h('div.panel.empty', DB.all('clq').length ? 'Aucun claquage avec ces filtres.' : 'Aucun claquage. Commence par « Nouveau claquage ».'));
  };
  view(h('div.row.sb.mb', h('h1', 'Claquages XDV'), h('div.row', seg([['l', 'Dossiers'], ['k', 'KPI au 100 km']], 'l', v => v === 'k' && go('#claquages/kpi')), h('button.pri', { type: 'button', onclick: nouveauClq }, '+ Nouveau claquage'))),
    h('div.panel.mb', h('details.filt', { open: innerWidth > 700 }, h('summary', 'Filtrer et chercher'), h('div.fs', F('Période', sel(c, 'an', per, draw)), F('Section', sel(c, 'sec', [['', 'Toutes'], ['BR', 'Branchement'], ['DI', 'Distribution'], ...SECS.map(x => [x.k, x.l])], draw)), F('Après', sel(c, 'et', [['', 'Armure et gainage'], ['ARM', 'Armure'], ['GAI', 'Gainage']], draw)),
      F('État', sel(c, 'st', [['', 'Tous'], ['open', 'Bobines à traiter'], ['Conforme', 'Conforme'], ['Traitement non écrit', 'Traitement non écrit'], ['nc', 'Sans cause']], draw)), F('Cause', sel(c, 'ca', [['', 'Toutes'], ...cfg().causes], draw)), F('Chercher', h('input', { type: 'search', value: c.q, placeholder: 'bobine, mot, n°', oninput: e => { c.q = e.target.value.trim(); draw(); } }))))),
    h('div.panel', tb)); draw();
}

/* ---------- dossier ---------- */
function dossier(id) {
  const r = DB.get(id); if (!r) return view(h('div.panel.empty', "Ce dossier n'existe plus. ", h('a', { href: '#claquages' }, 'Retour à la liste')));
  lists(); const c = cfg(), head = h('div'), path = h('div'), tree = h('div'), acts = h('div'), ctl = h('div');
  const ch = async () => { await DB.save(r); drawHead(); }, chP = async () => { await ch(); drawPath(); drawTree(); };
  function drawHead() {
    const m = manque(r), n = NCHK(r), s = claq(r);
    fill(head, h('div.row.sb', h('div', h('a.small', { href: '#claquages' }, '← Tous les claquages'), h('h1', r.no + ' · ' + (s.bob || 'bobine ?')), h('p.mut', { style: 'margin:4px 0 0' }, `${secL(r.sec)} (${GRPS[secG(r.sec)]}) · après ${ETC[r.etape].toLowerCase()} · ${fd(r.date || r.mois)}${s.machine ? ' · ' + s.machine : ''}${s.m ? ' · ' + fm(s.m) : ''}`)),
      h('div.row', stB(etatClq(r)), m.length ? bdg(`${n - m.length} infos sur ${n}`, 'a') : bdg('✓ Dossier complet', 'g'))), m.length ? h('p.small.mut', { style: 'margin-top:8px' }, 'Reste à compléter : ' + m.join(', ') + '.') : '');
    fill(ctl, ...controles([r]).map(x => h('p.note', '⚠ ' + x.txt.replace(/^[^:]+: /, ''))));
  }
  function drawPath() {
    const S = (t, k, mk, hit) => h('div.stp', { cls: hit ? 'hit' : '' }, h('h3', t, hit ? bdg('● Claquée ici', 'r') : ''), h('div.fs', F('Date', dte(r[k], 'date', async () => { if (hit) r.date = r[k].date; await chP(); })), F('Machine', sel(r[k], 'machine', ['', ...mk], chP)), F('Opérateur', inp(r[k], 'op', e => { r[k].op = e.target.value = e.target.value.toUpperCase(); chP(); }, { list: 'dl-ops' }), 'full'), F('Bobine', bobI(r[k], 'bob', chP)), F('Métrage', metI(r[k], 'm', chP))));
    fill(path, h('div.path', h('div.stp', h('h3', 'Isolation'), h('div.fs', F('Machine', sel(r.iso, 'machine', ['', ...c.mIso], ch)), F('Phase 1', bobI(r.iso, 'b1', ch)), F('Phase 2', bobI(r.iso, 'b2', ch)), F('Phase 3', bobI(r.iso, 'b3', ch)))),
      S('Assemblage', 'ass', c.mAss), S('Armure', 'arm', c.mArm, r.etape === 'ARM'), r.etape === 'GAI' ? S('Gainage', 'gai', c.mGai, true) : ''),
      h('div.row.mt', F('Section', sel(r, 'sec', SECS.map(x => [x.k, x.l]), ch)), F('Claquage trouvé après', sel(r, 'etape', [['ARM', 'Armure'], ['GAI', 'Gainage']], async () => { const d = r.date; if (r.etape === 'GAI' && !r.gai.date) r.gai.date = d; r.date = claq(r).date || d; await chP(); })), F('Bout de la bobine', sel(r, 'pos', [['', '—'], ['INT', 'Intérieur'], ['EXT', 'Extérieur']], ch))));
  }
  /* arbre : bobine -> traitement -> sorties -> traitement… */
  function drawTree() {
    const root = claq(r), b = bilan(r), node = (id, bob, m, ok) => {
      const t = trtOf(r, id);
      return h('li', h('div.nd', h('span.bob', { cls: ok }, (ok === 'K' ? '● ' : '✓ ') + (bob || '?') + ' · ' + fm(m)), h('span.small.mut', ok === 'C' ? 'conforme' : id === 'root' ? 'claquée' : 'encore claquée'), ok === 'K' && !t && !r.clos ? h('button.pri.sm', { type: 'button', onclick: () => trtForm(id, bob, m) }, '+ ' + (id === 'root' ? '1er traitement' : (niveau(r, r.trt.find(x => x.out.some(o => o.id === id)).id) + 1) + 'ème traitement')) : ''),
        t ? h('ul', h('li', h('div.tt', h('b', (niveau(r, t.id) === 1 ? '1er' : niveau(r, t.id) + 'ème') + ' traitement'), h('span', fd(t.date)), h('span', t.machine || 'machine ?'), h('span', t.op || 'opérateur ?'), t.dec ? h('span', 'découpage ' + fm(t.dec)) : '', t.obs ? h('span.mut', t.obs) : '', h('button.lk.small', { type: 'button', onclick: () => trtForm(id, bob, m, t) }, 'Modifier')), h('ul', t.out.map(o => node(o.id, o.b, o.m, o.ok))))) : '');
    };
    const T = b.conf + b.att + (b.perdu || 0), w = v => (100 * v / T) + '%';
    fill(tree, h('ul.tree', node('root', root.bob, root.m, 'K')),
      r.trt.length && T ? h('div', h('div.bilan', { role: 'img', 'aria-label': `Conforme ${fm(b.conf)}, à traiter ${fm(b.att)}, perdu ${fm(b.perdu)}` }, b.conf ? h('i.c', { style: 'width:' + w(b.conf) }, b.conf / T > .12 ? nf(100 * b.conf / T, 1) + ' %' : '') : '', b.att ? h('i.k', { style: 'width:' + w(b.att) }, b.att / T > .12 ? nf(100 * b.att / T, 1) + ' %' : '') : '', b.perdu ? h('i.p', { style: 'width:' + w(b.perdu) }, b.perdu / T > .12 ? nf(100 * b.perdu / T, 1) + ' %' : '') : ''), h('p.small', `Récupéré conforme ${fm(b.conf)} · encore à traiter ${fm(b.att)} · perdu (découpage, écart) ${b.perdu == null ? '—' : fm(b.perdu)}`)) : '',
      !r.trt.length ? h('label.small', { style: 'display:flex;gap:8px;align-items:center;margin-top:8px' }, h('input', { type: 'checkbox', checked: r.clos, onchange: async e => { r.clos = e.target.checked; await ch(); drawTree(); } }), 'Bobine déjà traitée, je n’ai pas le détail des traitements') : '');
  }
  function trtForm(inId, bob, m, t0) {
    const t = t0 ? JSON.parse(JSON.stringify(t0)) : { id: uid('t'), in: inId, date: today(), machine: '', op: '', out: [], dec: null, obs: '' }, used = id => !!trtOf(r, id);
    if (!t.out.length) t.out.push({ id: uid('o'), b: '', m: null, ok: 'C' }, { id: uid('o'), b: '', m: null, ok: 'C' });
    const L = h('div.lin'), sum = h('p.small'), err = h('p.err');
    const tot = () => { const s = t.out.reduce((a, o) => a + (o.m || 0), 0), e = m == null ? null : m - s - (t.dec || 0); sum.textContent = `Entrée ${fm(m)} · sorties ${fm(s)} · découpage ${fm(t.dec || 0)}` + (e == null ? '' : ` · écart ${fm(e)}`); };
    const draw = () => { fill(L, ...t.out.map((o, i) => h('div.ln', { style: 'grid-template-columns:1.2fr 1fr 1.6fr 38px' }, F('Bobine de sortie ' + (i + 1), bobI(o, 'b', tot)), F('Métrage', metI(o, 'm', tot)), F('Résultat du test', radio(o, 'ok', [['C', '✓ Conforme'], ['K', '● Claquée']])), h('button.x', { type: 'button', 'aria-label': 'Retirer cette bobine', title: used(o.id) ? 'Cette bobine a déjà un traitement' : 'Retirer', disabled: used(o.id) || t.out.length === 1, onclick: () => { t.out.splice(i, 1); draw(); } }, '×')))); tot(); };
    draw();
    const save = async () => { t.out = t.out.filter(o => o.b || o.m || used(o.id)); if (!t.out.length) { t.out.push({ id: uid('o'), b: '', m: null, ok: 'C' }); draw(); err.textContent = 'Écris au moins une bobine de sortie.'; return; }
      if (t.out.some(o => o.ok === 'C' && used(o.id))) { err.textContent = 'Une bobine marquée conforme a déjà un traitement suivant : laisse-la claquée ou supprime d’abord le traitement suivant.'; return; }
      const i = r.trt.findIndex(x => x.id === t.id); if (i < 0) r.trt.push(t); else r.trt[i] = t; await ch(); lists(); drawTree(); closeD(); const n = open_(r).length; toast(n ? 'Traitement enregistré. Reste ' + plur(n, 'bobine') + ' à traiter.' : 'Traitement enregistré. Toute la bobine est conforme.'); };
    const drop = async () => { const kill = id => { const x = r.trt.find(z => z.id === id); if (!x) return; r.trt = r.trt.filter(z => z !== x); x.out.forEach(o => { const y = trtOf(r, o.id); y && kill(y.id); }); }; kill(t.id); await ch(); drawTree(); toast('Traitement supprimé'); };
    dialog((t0 ? 'Modifier le traitement' : 'Traitement') + ' de ' + (bob || 'la bobine') + ' · ' + fm(m), [h('div.fs', F('Date', dte(t, 'date')), F('Machine', sel(t, 'machine', ['', ...c.mTrt])), F('Opérateur', inp(t, 'op', e => { t.op = e.target.value = e.target.value.toUpperCase(); }, { list: 'dl-ops' })), F('Découpage (chute)', metI(t, 'dec', tot))),
      L, h('div.row.sb', h('button.sm', { type: 'button', onclick: () => { t.out.push({ id: uid('o'), b: '', m: null, ok: 'C' }); draw(); } }, '+ Autre bobine de sortie'), sum), F('Remarque', inp(t, 'obs')), err], [h('button.pri', { type: 'button', onclick: save }, 'Enregistrer le traitement'), t0 ? h('button.danger', { type: 'button', onclick: () => ask('Supprimer ce traitement et ceux qui le suivent ?', 'Supprimer', drop) }, 'Supprimer') : ''], 'big');
  }
  drawHead(); drawPath(); drawTree();
  view(head, ctl, h('section.panel.mt', h('h2', 'Parcours de la bobine'), path), h('section.panel', h('h2', 'Traitements du claquage'), tree),
    h('div.g2.mt', h('section.panel', h('h2', 'Cause'), h('div.lin', F('Type de cause (pour le Pareto)', sel(r, 'causeCat', [['', 'À analyser'], ...c.causes], ch)), h('div', h('label.f', 'Phase touchée'), multi(r, 'ph', [['1', 'Phase 1'], ['2', 'Phase 2'], ['3', 'Phase 3']], ch)), F('Explication', area(r, 'cause', ch, { rows: 4, placeholder: 'Ce que l’analyse de l’échantillon a montré' })), F('Remarque', area(r, 'obs', ch, { rows: 2 })))),
      h('section.panel', h('h2', 'Photos'), photosBox(r, ch))), h('section.panel.mt', h('h2', "Plan d'action"), acts),
    h('div.row.sb.mt', srcL(r), h('button.danger.sm', { type: 'button', onclick: () => ask('Supprimer le dossier ' + r.no + ' ?', 'Supprimer le dossier', async () => { for (const a of DB.all('act').filter(a => a.liens.includes(r.id))) { a.liens = a.liens.filter(x => x !== r.id); a.liens.length ? await DB.save(a) : await DB.del(a); } await DB.del(r); go('#claquages'); toast('Dossier supprimé'); }) }, 'Supprimer le dossier')));
  actsBox(acts, 'clq', r.id);
}
const srcL = r => h('p.src', r.cb ? `Saisi par ${r.cb}` + (r.ub && r.up ? ` · dernière modification par ${r.ub}, ${fd(r.up.slice(0, 10))}` : '') : r.src ? `Repris d'Excel : ${r.src.f}, onglet « ${r.src.o} », ligne ${r.src.l}` + (r.src2 ? `, et ${r.src2.f}, ligne ${r.src2.l}` : '') : 'Saisi dans l’application');

/* ---------- actions (communes aux 3 suivis) ---------- */
const SUIVI = { clq: 'Claquages', spk: 'Sparks', cert: 'CERT' };
function lienL(id) { const r = DB.get(id); if (!r) return null; if (r.t === 'clq') return { l: r.no + ' ' + claq(r).bob, h: '#claquages/' + id }; if (r.t === 'spkm') return { l: 'Sparks ' + fmo(r.mois), h: '#sparks/' + r.mois }; if (r.t === 'op') return { l: artL(r.art) + ' ' + fmo(moisDe(r)), h: '#cert/' + moisDe(r) + '/' + r.art }; return null; }
function actForm(a0, suivi, lien, done) {
  const a = a0 ? JSON.parse(JSON.stringify(a0)) : { id: uid('act'), t: 'act', suivi, liens: lien ? [lien] : [], txt: '', qui: [], quand: '', statut: 'En cours', solde: '', photos: [], obs: '' }; lists(); const q = { v: a.qui.join(' / ') }, err = h('p.err');
  const save = async () => { a.qui = q.v.split(/\s*[\/,;]\s*/).filter(Boolean); if (!a.txt) { err.textContent = 'Écris l’action.'; return; } if (a.statut === 'Soldé' && !a.solde) a.solde = today(); if (a.statut !== 'Soldé') a.solde = ''; await DB.save(a); closeD(); done(); toast('Action enregistrée'); };
  dialog(a0 ? 'Modifier l’action' : 'Nouvelle action', [F('Action', area(a, 'txt', null, { rows: 3 })), h('div.fs', F('Qui (sépare par /)', inp(q, 'v', null, { list: 'dl-resp' })), F('Délai', dte(a, 'quand')), F('Statut', sel(a, 'statut', [...(a.statut ? [] : [['', 'À renseigner']]), ...STATUTS])), F('Soldée le', dte(a, 'solde'))), F('Remarque', inp(a, 'obs')), h('div', h('h3', 'Photos'), photosBox(a, async () => {}, ['Action', 'Avant', 'Après'])), err],
    [h('button.pri', { type: 'button', onclick: save }, 'Enregistrer l’action'), a0 ? h('button.danger', { type: 'button', onclick: () => ask('Supprimer cette action ?', 'Supprimer', async () => { await DB.del(a); done(); toast('Action supprimée'); }) }, 'Supprimer') : '']);
}
function actRow(a, done, showL) {
  const L = a.liens.map(lienL).filter(Boolean);
  return h('tr', h('td', a.txt, a.photos.length ? h('span.sub', plur(a.photos.length, 'photo')) : '', a.obs ? h('span.sub', a.obs) : ''), showL ? h('td', bdg(SUIVI[a.suivi], ''), h('span.sub', L.slice(0, 3).map((x, i) => [i ? ', ' : '', h('a', { href: x.h }, x.l)]), L.length > 3 ? ' et ' + plur(L.length - 3, 'autre') : '')) : '', h('td', a.qui.join(' / ') || h('span.mut', '—')),
    h('td.nw', a.quand ? fd(a.quand) : h('span.mut', 'sans délai'), retard(a) ? h('span.sub', bdg('⚠ En retard', 'r')) : ''), h('td', sel(a, 'statut', [...(a.statut ? [] : [['', 'À renseigner']]), ...STATUTS], async () => { a.solde = a.statut === 'Soldé' ? today() : ''; await DB.save(a); done(); }, { 'aria-label': 'Statut', style: 'min-width:130px' }), a.solde ? h('span.sub', 'le ' + fd(a.solde)) : ''), h('td.nw', h('button.sm', { type: 'button', onclick: () => actForm(a, a.suivi, null, done) }, 'Modifier'), !showL && a.liens.length > 1 ? h('span.sub', 'commune à ' + a.liens.length + ' cas') : ''));
}
function actsBox(box, suivi, id) {
  const draw = () => {
    const L = DB.all('act').filter(a => a.liens.includes(id)), O = DB.all('act').filter(a => a.suivi === suivi && !a.liens.includes(id)).sort((a, b) => b.liens.length - a.liens.length), pick = { v: '' };
    fill(box, L.length ? table(['Action', 'Qui', 'Délai', 'Statut', ''], L.map(a => actRow(a, draw))) : h('p.mut', 'Aucune action.'), h('div.row.mt.end', h('button.pri', { type: 'button', onclick: () => actForm(null, suivi, id, draw) }, '+ Nouvelle action'), O.length ? F('Ou reprendre une action déjà écrite', sel(pick, 'v', [['', 'Choisir…'], ...O.map(a => [a.id, (a.txt.length > 90 ? a.txt.slice(0, 90) + '…' : a.txt) + (a.statut ? ' (' + a.statut + ')' : '')])], async () => { const a = DB.get(pick.v); if (!a) return; a.liens.push(id); await DB.save(a); draw(); toast('Action liée'); }, { style: 'max-width:620px' })) : ''));
  }; draw();
}
const actF = { su: '', st: 'open', q: '' };
function pageActions() {
  const k = h('div'), tb = h('div'), c = actF;
  const draw = () => {
    const A = DB.all('act'), n = f => A.filter(f).length;
    fill(k, h('div.kpis', tile('Actions', A.length), tile('En cours', n(a => a.statut === 'En cours')), tile('Soldées', n(a => a.statut === 'Soldé'), A.length ? nf(100 * n(a => a.statut === 'Soldé') / A.length) + ' % du total' : ''), tile('En retard', n(retard), 'délai dépassé', n(retard) > 0), tile('Ouvertes sans délai', n(a => a.statut !== 'Soldé' && !a.quand))));
    const L = A.filter(a => (!c.su || a.suivi === c.su) && (!c.st || (c.st === 'open' ? a.statut !== 'Soldé' : c.st === 'late' ? retard(a) : c.st === 'nd' ? a.statut !== 'Soldé' && !a.quand : a.statut === c.st)) && (!c.q || (a.txt + a.qui.join(' ') + a.obs).toLowerCase().includes(c.q.toLowerCase()))).sort((a, b) => (retard(b) - retard(a)) || (a.quand || '9').localeCompare(b.quand || '9'));
    fill(tb, h('p.mut', plur(L.length, 'action')), L.length ? table(['Action', 'Pour', 'Qui', 'Délai', 'Statut', ''], L.map(a => actRow(a, draw, true))) : h('div.empty', 'Aucune action avec ces filtres.'));
  };
  view(h('div.row.sb', h('h1', "Plan d'action"), h('span.mut.small', 'Les actions se créent dans le dossier du claquage, le mois sparks ou l’article CERT.')), k, h('div.panel.mb', h('div.fs', F('Suivi', sel(c, 'su', [['', 'Les 3 suivis'], ...Object.entries(SUIVI)], draw)), F('Statut', sel(c, 'st', [['open', 'Pas encore soldées'], ['late', 'En retard'], ['nd', 'Ouvertes sans délai'], ['Soldé', 'Soldées'], ['', 'Toutes']], draw)), F('Chercher', h('input', { type: 'search', value: c.q, placeholder: 'mot ou responsable', oninput: e => { c.q = e.target.value.trim(); draw(); } })))), h('div.panel', tb)); draw();
}

/* ---------- KPI au 100 km ---------- */
let kpiAn = '';
function pageKpi() {
  const y0 = today().slice(0, 4), ys = [...new Set([y0, ...DB.all('kpi').map(k => k.mois.slice(0, 4)), ...DB.all('clq').map(r => moisDe(r).slice(0, 4))])].sort().reverse(); kpiAn = kpiAn || y0; const box = h('div');
  const get = (m, g) => DB.get(`kpi-${m}-${g}`) || { id: `kpi-${m}-${g}`, t: 'kpi', mois: m, grp: g, km: null, nA: null, nG: null, obs: '' };
  const draw = () => fill(box, ...['BR', 'DI'].map(g => { const P = kpiPer(DB.all(), kpiAn, g); return h('section.panel', h('h2', GRPS[g] + (g === 'BR' ? ' (XDV 35)' : ' (XDV 95, 150, 240)')), table(['Mois', '#Métrage contrôlé', '#Dossiers armure', '#Dossiers gainage', 'Nombre retenu', '#Taux armure', '#Taux gainage', '#Total au 100 km'], [...moisDeLan(kpiAn).map(m => { const x = kpiMois(DB.all(), m, g), k = get(m, g), sv = async () => { await DB.save(k); draw(); }, dif = x.force && (x.nA !== x.dA || x.nG !== x.dG);
    return h('tr', h('td', fmo(m), k.obs ? h('span.sub', { style: 'white-space:normal;max-width:260px' }, k.obs) : ''), h('td.n', metI(k, 'km', sv, { 'aria-label': 'Métrage ' + fmo(m), style: 'text-align:right;max-width:130px' })), h('td.n', x.dA), h('td.n', x.dG),
      h('td', x.force ? h('div.kn', intI(k, 'nA', sv, { 'aria-label': 'Armure retenu' }), h('span.small', 'arm.'), intI(k, 'nG', sv, { 'aria-label': 'Gainage retenu' }), h('span.small', 'gain.'), h('button.sm', { type: 'button', onclick: async () => { k.nA = k.nG = null; await sv(); } }, 'Compter les dossiers')) : h('div.kn', h('span.small.mut', 'compté sur les dossiers'), h('button.lk.small', { type: 'button', onclick: async () => { k.nA = x.dA; k.nG = x.dG; await sv(); } }, 'corriger')), dif ? h('span.sub', 'chiffre du fichier Excel, différent des dossiers') : ''),
      h('td.n', nf(x.tA, 2)), h('td.n', nf(x.tG, 2)), h('td.n', h('b', nf(x.taux, 2)))); }), h('tr.tot', h('td', 'Année ' + kpiAn), h('td.n', fm(P.km)), h('td', ''), h('td', ''), h('td', plur(P.n, 'claquage')), h('td', ''), h('td', ''), h('td.n', nf(P.taux, 2)))])); }));
  view(h('div.row.sb.mb', h('h1', 'Claquages XDV'), h('div.row', F('', sel({ v: kpiAn }, 'v', ys, e => { kpiAn = e.target.value; draw(); }, { 'aria-label': 'Année' })), seg([['l', 'Dossiers'], ['k', 'KPI au 100 km']], 'k', v => v === 'l' && go('#claquages')))), h('p.mut', 'Écris seulement le métrage contrôlé du mois : le nombre de claquages se compte tout seul à partir des dossiers. Taux = claquages × 100 000 ÷ métrage.'), box); draw();
}
