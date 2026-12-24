/* ===== core : listes, formats, règles de calcul (sans DOM, testable avec node) ===== */
const SECS = [{ k: '35', l: 'XDV 35', g: 'BR' }, { k: '95', l: 'XDV 95', g: 'DI' }, { k: '150', l: 'XDV 150', g: 'DI' }, { k: '240', l: 'XDV 240', g: 'DI' }];
const GRPS = { BR: 'Branchement', DI: 'Distribution' };
const secL = k => (SECS.find(s => s.k === k) || { l: k || '—' }).l, secG = k => (SECS.find(s => s.k === k) || {}).g || 'DI';
const ETC = { ARM: 'Armure', GAI: 'Gainage' };
const ETAPES = [{ k: 'ISO', l: 'Isolation', prev: [] }, { k: 'ASS', l: 'Assemblage', prev: ['ISO'] }, { k: 'RUB', l: 'Rubanage', prev: ['ASS'] }, { k: 'G1', l: '1er gainage', prev: ['RUB', 'ASS'] },
  { k: 'G2', l: '2ème gainage', prev: ['G1'] }, { k: 'TRT', l: 'Traitement', prev: ['G2'] }, { k: 'DEV', l: 'Dévidage', prev: ['TRT', 'G2'] }];
const etapeL = k => (ETAPES.find(e => e.k === k) || { l: k }).l;
const STATUTS = ['À lancer', 'En cours', 'Soldé'], ETATS = ['Livré', 'Conforme', 'RAS', 'Commande spéciale', 'Essai', 'Non conforme'];
const COUL = ['1', '2', '3', '4', 'Noir', 'Marron', 'Gris', 'Bleu'];
const KPH = ['Échantillon', 'Cause', 'Action', 'Autre'];
const NONID = 'Cause non identifiée';
const DEF_CFG = {
  id: 'settings', t: 'cfg', agent: '', entete: '', logo: null, objSpark: null, objBR: null, objDI: null, tol: 5,
  causes: ['Écrasement', 'Manutention / chariot', 'Choc mécanique', 'Guide-câble', 'Frottement', 'Paillettes / épines', 'Défaut spark', 'Âme sale', 'Aspect isolation', 'Coincement au gainage', 'Autre', NONID],
  mIso: ['TROESTER 1', 'MONOSIL 1'], mAss: ['DR 1', 'DR 2'], mArm: ['AR 1', 'AR 2', 'AR 5'], mGai: ['G 2'], mTrt: ['AR 1', 'AR 2', 'AR 5', 'N 2'],
  ops: [], resp: [],
  typesDef: ['Câble nu', 'Défaut de gaine', 'Spark', 'Spark non déclaré', 'Attache', 'À-coup', 'Pliage', 'Défaut de bourrage', "Défaut d'assemblage", 'Frottement', 'Centrage', 'Aspect', 'Trancannage', 'Bout', 'Autre'],
  motifs: ['Changement feuillard', 'Contrôle qualité', 'Changement bobine émission', 'Vu sur bobine émission', 'Arrêt machine', 'Anomalie'],
  causesC: ['Arrêt machine', "Problème d'assemblage", 'Défaut spark', 'Pliage', 'Gaine déchirée', 'Défaut de gaine', 'Défaut de bourrage', 'Erreur de métrage lancé', 'Attache / changement bobine', 'Manutention / frottement', 'Paillettes / matière', 'Câble nu', 'Centrage / essais', 'Erreur opérateur', 'Commande spéciale', 'Autre'],
  mc: { ISO: ['TROESTER 3'], ASS: ['COR6', 'COR4', 'COR1', 'CDT 2', 'CDT 1250/2', 'CDT1250 (3)', 'DR 2', 'RL 1600'], RUB: ['AR 3'], G1: ['G 3'], G2: ['G 1'], TRT: [], DEV: ['N 3', 'AR 4', 'AR 3'] },
  std: { '2x4': 2000, '4x4': 2000, '2x6': 2000, '4x6': 2000, '2x10': 2000, '4x10': 1000, '2x16': 1000, '4x16': 1600, '4x1.5': 1600, '7x1.5': 2000, '10x1.5': 1000, '14x1.5': 1000, '19x1.5': 1000, '27x1.5': 800, '7x4': 1000, '10x4': 1600, '14x4': 1600, '19x4': 550, '2x25': 800, '3x25+16': 800, '3x50+25': null, '3x95+35': 550 }
};
/* motifs qui font partie du travail normal : pas comptés comme anomalie */
const NORMAL = ['Changement feuillard', 'Contrôle qualité', 'Changement bobine émission'];
const MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'], MC = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];

const pad = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const uid = p => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const fd = s => s && s.length >= 10 ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : s ? fmo(s) : '—';
const fmo = s => s ? MOIS[+s.slice(5, 7) - 1] + ' ' + s.slice(0, 4) : '';
const daysIn = mo => new Date(+mo.slice(0, 4), +mo.slice(5, 7), 0).getDate();
const nf = (v, d = 0) => v == null || !isFinite(v) ? '—' : (Math.round(v * 10 ** d) / 10 ** d).toLocaleString('fr-FR', { maximumFractionDigits: d }).replace(/\u202f/g, ' ');
const fm = v => v == null ? '—' : nf(v) + ' m';
const plur = (n, s, p) => nf(n) + ' ' + (n > 1 ? p || s + 's' : s);

/* '4,2 km' -> 4200 ; '4200' -> 4200 ; '4.2' -> 4200 (un nombre à virgule sous 20 est en km) ; '' -> null */
function parseM(v) {
  if (typeof v === 'number') return Math.round(v);
  const s = String(v ?? '').replace(/[\s\u202f\u00a0]/g, '').toUpperCase(); if (!s) return null;
  const m = s.match(/^(\d+)(?:[.,](\d+))?(K?M?)$/); if (!m) return NaN;
  let x = parseFloat(m[1] + (m[2] ? '.' + m[2] : '')); if (m[3][0] === 'K' || (m[2] && x < 20)) x *= 1000;
  return Math.round(x);
}
/* 'dxd2' -> 'DXD 002' garde les chiffres tapés : 'dxd002' -> 'DXD 002' ; 'ez12345678' -> 'EZ12345678' */
function normB(s) {
  const t = String(s ?? '').replace(/\s+/g, '').toUpperCase(), m = t.match(/^([A-Z]+)(\d+)$/);
  return m ? m[1] + (m[1].length <= 3 && m[2].length <= 3 ? ' ' : '') + m[2] : String(s ?? '').trim().toUpperCase();
}
const keyB = s => { const t = String(s ?? '').replace(/\(.*?\)/g, '').replace(/\s+/g, '').toUpperCase(), m = t.match(/^([A-Z]+)0*(\d+)$/); return m ? m[1] + m[2] : t; };
const moisDe = r => r.date ? r.date.slice(0, 7) : r.mois || '';
const inPer = (mo, per) => !per || (per.length === 4 ? mo.slice(0, 4) === per : mo === per);

/* ---------- claquages ---------- */
const step0 = () => ({ date: '', machine: '', op: '', bob: '', m: null });
const newClq = o => ({ t: 'clq', no: '', date: today(), mois: '', sec: '35', pos: '', etape: 'ARM', iso: { machine: 'TROESTER 1', b1: '', b2: '', b3: '' }, ass: step0(), arm: step0(), gai: step0(), trt: [], clos: false, ph: [], causeCat: '', cause: '', obs: '', photos: [], ...o });
const claq = r => r.etape === 'GAI' ? r.gai : r.arm;
/* chaque sortie claquée doit être l'entrée d'un traitement suivant */
function outs(r) { return r.trt.flatMap(t => t.out.map(o => ({ ...o, trt: t }))); }
const trtOf = (r, id) => r.trt.find(t => t.in === id);
function open_(r) {
  const root = claq(r), L = [];
  if (!trtOf(r, 'root')) { if (!r.clos) L.push({ id: 'root', b: root.bob, m: root.m }); return L; }
  outs(r).forEach(o => { if (o.ok === 'K' && !trtOf(r, o.id)) L.push(o); });
  return r.clos ? [] : L;
}
const niveau = (r, id) => { let n = 1, t = r.trt.find(x => x.id === id), guard = 0; while (t && t.in !== 'root' && guard++ < 50) { n++; t = r.trt.find(x => x.out.some(o => o.id === t.in)); } return n; };
const nbTrt = r => r.trt.length ? Math.max(...r.trt.map(t => niveau(r, t.id))) : 0;
function bilan(r) {
  const conf = outs(r).filter(o => o.ok === 'C').reduce((a, o) => a + (o.m || 0), 0), op = open_(r), att = op.reduce((a, o) => a + (o.m || 0), 0), m = claq(r).m;
  return { conf, att, perdu: r.trt.length && m ? Math.max(0, m - conf - att) : null };
}
const etatClq = r => { const o = open_(r); return o.length ? (r.trt.length ? 'Traitement en cours' : 'À traiter') : r.trt.length && !r.trt.every(t => !t.out.length) ? 'Conforme' : 'Traitement non écrit'; };
function manque(r) {
  const L = [], c = claq(r);
  if (!r.date) L.push('date'); if (!c.bob) L.push('bobine'); if (!c.m) L.push('métrage'); if (!c.machine) L.push('machine'); if (!c.op) L.push('opérateur');
  if (!(r.iso.b1 && r.iso.b2 && r.iso.b3)) L.push('phases isolation'); if (!r.ass.bob) L.push('assemblage'); if (r.etape === 'GAI' && !r.arm.bob) L.push('armure');
  if (!r.photos.length) L.push('photo'); if (!r.causeCat) L.push('cause'); if (!r.trt.length) L.push('traitement');
  return L;
}
const NCHK = r => r.etape === 'GAI' ? 11 : 10;

/* ---------- KPI claquage au 100 km ---------- */
function kpiMois(recs, mo, g) {
  const D = recs.filter(r => r.t === 'clq' && secG(r.sec) === g && moisDe(r) === mo), k = recs.find(r => r.t === 'kpi' && r.mois === mo && r.grp === g);
  const dA = D.filter(r => r.etape === 'ARM').length, dG = D.length - dA, force = !!k && (k.nA != null || k.nG != null);
  const nA = force ? k.nA || 0 : dA, nG = force ? k.nG || 0 : dG, km = k && k.km ? k.km : null, n = nA + nG, vide = !km && !n;
  return { mo, g, dA, dG, nA, nG, n, km, force, vide, tA: km ? 1e5 * nA / km : null, tG: km ? 1e5 * nG / km : null, taux: km ? 1e5 * n / km : null, k };
}
const moisDeLan = y => MOIS.map((_, i) => y + '-' + pad(i + 1));
function kpiPer(recs, per, g) {
  const ms = per.length === 4 ? moisDeLan(per) : [per], gs = g ? [g] : ['BR', 'DI'], L = gs.flatMap(x => ms.map(m => kpiMois(recs, m, x)));
  const n = L.reduce((a, x) => a + x.n, 0), km = L.reduce((a, x) => a + (x.km || 0), 0), nkm = L.filter(x => x.km).reduce((a, x) => a + x.n, 0);
  return { n, km, taux: km ? 1e5 * nkm / km : null, d: L.reduce((a, x) => a + x.dA + x.dG, 0) };
}

/* ---------- sparks ---------- */
const spkN = r => (r.iso || 0) + (r.epi || 0);
const spkVide = r => !r || (r.bob == null && r.iso == null && r.epi == null);
function spkPer(recs, per) {
  const D = recs.filter(r => r.t === 'spk' && inPer(r.date, per) || (r.t === 'spk' && inPer(r.date.slice(0, 7), per))), s = f => D.reduce((a, r) => a + (r[f] || 0), 0);
  const bob = s('bob'), iso = s('iso'), epi = s('epi');
  return { bob, iso, epi, n: iso + epi, taux: bob ? 100 * (iso + epi) / bob : null, tI: bob ? 100 * iso / bob : null, tE: bob ? 100 * epi / bob : null };
}
/* par section : total du mois repris d'Excel (jusqu'à la date until) + détails saisis après */
function spkSec(recs, per) {
  const o = {}; const add = (s, f, n) => { (o[s] = o[s] || { iso: 0, epi: 0, nc: 0 })[f] += n; };
  const M = recs.filter(r => r.t === 'spkm' && inPer(r.mois, per)), lim = {}; M.forEach(m => { if (m.hist && m.until) { lim[m.mois] = m.until; Object.entries(m.hist).forEach(([s, h]) => ['iso', 'epi', 'nc'].forEach(f => add(s, f, h[f] || 0))); } });
  recs.filter(r => r.t === 'spk' && inPer(r.date.slice(0, 7), per) && r.date > (lim[r.date.slice(0, 7)] || '')).forEach(r => (r.det || []).forEach(d => add(d.sec || '?', d.ty === 'iso' ? 'iso' : 'epi', d.nb || 1)));
  return o;
}

/* ---------- CERT ---------- */
const court = (x, tol) => !!(x.m && x.std && x.m < x.std * (1 - (tol ?? 5) / 100));
const sectOf = a => String(a).replace(/^ICERT\s*/, '').split('x').pop();
const condOf = a => String(a).replace(/^ICERT\s*/, '').split(/[x+]/).slice(/^ICERT/.test(a) ? 0 : 1);
const artL = a => /^ICERT/.test(a) ? a : 'CERT ' + String(a).replace('x', ' × ').replace('.', ',');
const artN = s => { s = String(s ?? '').toUpperCase().replace(/\s+/g, '').replace(/,/g, '.'); let m = s.match(/^ICERT(\d+)/); if (m) return 'ICERT ' + m[1]; m = s.match(/(\d+)[X×*](\d+(?:\.\d+)?)(\+\d+)?$/); return m ? +m[1] + 'x' + m[2] + (m[3] || '') : ''; };
function certIndex(recs) {
  const ops = recs.filter(r => r.t === 'op'), R = new Map(), next = new Map();
  ops.forEach(o => o.rec.forEach(x => R.set(o.id + '/' + x.id, { o, x })));
  ops.forEach(o => o.em.forEach(e => { if (e.ref && R.has(e.ref)) (next.get(e.ref) || next.set(e.ref, []).get(e.ref)).push(o); }));
  return { ops, R, next };
}
/* toutes les réceptions en amont et en aval d'une réception */
function chaine(ix, ref) {
  const up = new Map(), down = new Map(), amont = r => { const c = ix.R.get(r); if (!c || up.has(r)) return; up.set(r, c); c.o.em.forEach(e => { if (e.ref) amont(e.ref); else if (e.b) up.set(r + '>' + e.b, { libre: e, o: c.o }); }); };
  const aval = r => (ix.next.get(r) || []).forEach(o => o.rec.forEach(x => { const q = o.id + '/' + x.id; if (!down.has(q)) { down.set(q, { o, x }); aval(q); } }));
  amont(ref); aval(ref); return { up, down };
}
/* bobines reçues à une étape précédente du même article, pas encore utilisées d'abord */
function dispo(ix, etape, art, exclude, mois) {
  const prev = (ETAPES.find(e => e.k === etape) || { prev: [] }).prev, out = [];
  ix.ops.forEach(o => { if (o.id === exclude || !prev.includes(o.etape)) return; if (mois) { const e = (+mois.slice(0, 4) - +moisDe(o).slice(0, 4)) * 12 + +mois.slice(5, 7) - +moisDe(o).slice(5, 7); if (e < 0 || e > 2) return; } if (!(o.art === art || (o.etape === 'ISO' && condOf(art).includes(sectOf(o.art))))) return;
    o.rec.forEach(x => { if (!x.b) return; const ref = o.id + '/' + x.id, n = (ix.next.get(ref) || []).filter(q => q.id !== exclude); out.push({ ref, b: x.b, ph: x.ph || '', m: x.m, et: o.etape, mois: moisDe(o), date: o.date, used: n.length, usedEt: n.map(q => q.etape) }); }); });
  /* une bobine assemblée puis rubanée n'est plus à prendre au gainage */
  return out.sort((a, b) => (a.used > 0) - (b.used > 0) || (b.date || b.mois).localeCompare(a.date || a.mois));
}
function certPer(recs, per, art, tol) {
  const ops = recs.filter(r => r.t === 'op' && inPer(moisDe(r), per) && (!art || r.art === art)), T = ops.filter(o => o.etape === 'DEV').flatMap(o => o.rec.map(x => ({ ...x, o }))), avS = T.filter(x => x.m && x.std), C = avS.filter(x => court(x, tol));
  return { ops, T, n: T.length, m: T.reduce((a, x) => a + (x.m || 0), 0), avS: avS.length, C, pc: avS.length ? 100 * C.length / avS.length : null, sans: C.filter(x => !x.cause && !x.causeCat), manq: C.reduce((a, x) => a + (x.std - x.m), 0) };
}
/* ---------- Pareto ---------- */
function compte(list, f, w) { const o = {}; list.forEach(x => { const k = f(x); if (k) o[k] = (o[k] || 0) + (w ? w(x) : 1); }); return Object.entries(o).sort((a, b) => b[1] - a[1]); }
function pareto(ent, max = 10) { if (ent.length <= max) return ent; const r = ent.slice(max - 1); return [...ent.slice(0, max - 1), ['Autres (' + r.length + ')', r.reduce((a, x) => a + x[1], 0)]]; }

/* ---------- contrôles de cohérence ---------- */
function controles(recs, now) {
  const L = [], add = (r, id, txt) => L.push({ r, id: r.id + '|' + id, txt }); now = now || today();
  recs.forEach(r => {
    if (r.t === 'clq') {
      const n = r.no + ' · ' + (claq(r).bob || ''), S = [['assemblage', r.ass], ['armure', r.arm], ['gainage', r.gai]].filter(x => x[1].date || x[1].m);
      for (let i = 1; i < S.length; i++) {
        if (S[i - 1][1].date && S[i][1].date && S[i - 1][1].date > S[i][1].date) add(r, 'd' + i, `${n} : ${S[i - 1][0]} le ${fd(S[i - 1][1].date)}, après ${S[i][0]} le ${fd(S[i][1].date)}`);
        if (S[i - 1][1].m && S[i][1].m && S[i][1].m > S[i - 1][1].m * 1.1) add(r, 'm' + i, `${n} : ${S[i][0]} ${fm(S[i][1].m)}, plus que ${S[i - 1][0]} ${fm(S[i - 1][1].m)}`);
      }
      r.trt.forEach(t => { const e = t.in === 'root' ? claq(r) : outs(r).find(o => o.id === t.in), s = t.out.reduce((a, o) => a + (o.m || 0), 0) + (t.dec || 0); if (e && e.m && s > e.m * 1.05) add(r, 't' + t.id, `${n} : les sorties du traitement (${fm(s)}) dépassent l'entrée (${fm(e.m)})`); });
      [r.date, r.ass.date, r.arm.date, r.gai.date].some(d => d && d > now) && add(r, 'f', `${n} : une date est dans le futur`);
    } else if (r.t === 'spk') { if ((r.bob || 0) > 45) add(r, 'b', `Sparks du ${fd(r.date)} : ${r.bob} bobines isolées en un jour, valeur inhabituelle`); else if (spkN(r) > (r.bob || 0)) add(r, 's', `Sparks du ${fd(r.date)} : ${plur(spkN(r), 'spark')} pour ${plur(r.bob || 0, 'bobine')}`); }
  });
  const NO = {}; recs.filter(r => r.t === 'clq' && r.no).forEach(r => { if (NO[r.no]) add(r, 'no', `Le numéro ${r.no} existe deux fois (${claq(NO[r.no]).bob} et ${claq(r).bob})`); else NO[r.no] = r; });
  const T = {}; recs.filter(r => r.t === 'op' && r.etape === 'DEV').forEach(o => o.rec.forEach(x => { if (x.b) (T[keyB(x.b)] = T[keyB(x.b)] || []).push({ o, x }); }));
  Object.values(T).forEach(a => { if (a.length > 1) add(a[1].o, 'dup' + a[1].x.id, `Touret ${a[0].x.b} écrit ${a.length} fois au dévidage (${[...new Set(a.map(z => fmo(moisDe(z.o))))].join(', ')})`); });
  return L;
}
const nextNo = (recs, y) => { const n = recs.filter(r => r.t === 'clq' && (r.no || '').startsWith('CLQ-' + y)).map(r => +r.no.split('-')[2] || 0); return 'CLQ-' + y + '-' + String(Math.max(0, ...n) + 1).padStart(3, '0'); };
const retard = a => a.statut !== 'Soldé' && a.quand && a.quand < today();

/* ---------- fusion de deux versions d'une fiche ---------- */
const eqJ = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b), obj = v => v && typeof v === 'object' && !Array.isArray(v), avecId = a => a.every(x => obj(x) && x.id);
/* b : dernière version commune, l : version de cet appareil, r : version de la base. Ce que chacun a changé est gardé ; si les deux ont changé la même case, celle de cet appareil gagne. */
function merge3(b, l, r) {
  if (eqJ(l, r) || eqJ(b, r)) return l; if (eqJ(b, l)) return r;
  if (Array.isArray(l) && Array.isArray(r)) {
    const B = Array.isArray(b) ? b : [];
    if (l.length + r.length && avecId(l) && avecId(r) && avecId(B)) {
      const find = (a, id) => a.find(x => x.id === id), out = []; l.forEach(x => { const y = find(r, x.id), z = find(B, x.id); if (y) out.push(merge3(z, x, y)); else if (!z || !eqJ(z, x)) out.push(x); });
      r.forEach(y => { if (find(l, y.id)) return; const z = find(B, y.id); if (!z || !eqJ(z, y)) out.push(y); }); return out;
    }
    if ([...l, ...r, ...B].every(x => x === null || typeof x !== 'object')) return [...l.filter(x => r.includes(x) || !B.includes(x)), ...r.filter(x => !l.includes(x) && !B.includes(x))];
    return l;
  }
  if (obj(l) && obj(r)) {
    /* supprimée d'un côté, modifiée de l'autre : on garde la fiche */
    if (l.t === 'del' && r.t !== 'del') return b && b.t !== 'del' && eqJ({ ...b, up: 0 }, { ...r, up: 0 }) ? l : r; if (r.t === 'del' && l.t !== 'del') return l;
    const o = {}; new Set([...Object.keys(l), ...Object.keys(r)]).forEach(k => { const v = merge3(b ? b[k] : undefined, l[k], r[k]); if (v !== undefined) o[k] = v; }); return o;
  }
  return l === undefined && b === undefined ? r : l;
}
/* met v dans o sans remplacer les objets déjà utilisés par la page ouverte */
function verser(o, v) {
  Object.keys(o).forEach(k => { if (!(k in v)) delete o[k]; });
  Object.keys(v).forEach(k => { const a = o[k], n = v[k]; if (obj(a) && obj(n)) verser(a, n); else if (Array.isArray(a) && Array.isArray(n)) { const L = n.map(x => { const y = obj(x) && x.id ? a.find(z => obj(z) && z.id === x.id) : null; return y ? verser(y, x) : x; }); a.splice(0, a.length, ...L); } else o[k] = n; });
  return o;
}
/* une fiche reçue ou importée a toujours la forme attendue par l'écran */
const TYPES = ['clq', 'act', 'kpi', 'spk', 'spkm', 'op', 'cfg', 'del'];
function forme(r) {
  if (!obj(r) || typeof r.id !== 'string' || !/^[\w.\-]{1,80}$/.test(r.id) || !TYPES.includes(r.t)) return null;
  const A = (o, ...k) => k.forEach(x => { if (!Array.isArray(o[x])) o[x] = []; }), T = (o, ...k) => k.forEach(x => { if (typeof o[x] !== 'string') o[x] = o[x] == null ? '' : String(o[x]); });
  if (r.t === 'clq') { ['iso', 'ass', 'arm', 'gai'].forEach(k => { if (!obj(r[k])) r[k] = k === 'iso' ? { machine: '', b1: '', b2: '', b3: '' } : step0(); }); A(r, 'trt', 'ph', 'photos'); T(r, 'no', 'date', 'mois', 'sec', 'etape', 'causeCat', 'cause', 'obs'); r.trt = r.trt.filter(obj); r.trt.forEach(t => A(t, 'out')); }
  if (r.t === 'act') { A(r, 'liens', 'qui', 'photos'); T(r, 'txt', 'quand', 'statut', 'obs', 'suivi'); }
  if (r.t === 'spk') { A(r, 'det'); T(r, 'date', 'obs'); } if (r.t === 'spkm') { A(r, 'notes', 'photos'); T(r, 'mois'); }
  if (r.t === 'op') { A(r, 'em', 'rec', 'photos'); T(r, 'mois', 'date', 'art', 'etape'); r.em = r.em.filter(obj); r.rec = r.rec.filter(obj); r.rec.forEach(x => { if (x.def && !Array.isArray(x.def)) x.def = []; }); }
  if (typeof r.up !== 'string') r.up = ''; return r;
}

if (typeof module !== 'undefined') module.exports = { merge3, verser, forme, parseM, normB, keyB, open_, niveau, nbTrt, bilan, etatClq, manque, kpiMois, kpiPer, spkPer, spkSec, certPer, certIndex, chaine, dispo, pareto, compte, controles, nextNo, artN, court, claq, newClq, outs, moisDe };
