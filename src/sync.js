/* ===== en ligne : connexion, synchronisation Firebase, comptes, mises à jour automatiques =====
   L'application écrit toujours d'abord sur l'appareil. Ce qui n'est pas encore envoyé attend dans la file DB.out et part
   dès qu'il y a du réseau. Chaque appareil ne demande que les fiches changées depuis sa dernière réception. */
const DOM_ID = 'suivi-process-imacab.example.com', LOGIN_RE = /^[a-z0-9][a-z0-9._-]{1,39}$/, mailDe = l => l.includes('@') ? l : l + '@' + DOM_ID;
const pwMal = (pw, l) => pw.length < 8 ? 'Mot de passe : 8 caractères minimum.' : !/[A-Za-z]/.test(pw) || !/\d/.test(pw) ? 'Mot de passe : mets des lettres et des chiffres.' : (l || '').split(/[._-]/).some(x => x.length >= 3 && pw.toLowerCase().includes(x)) ? 'Mot de passe : il ne doit pas contenir l’identifiant.' : '';
const ERR = { 'auth/invalid-credential': 'Identifiant ou mot de passe incorrect.', 'auth/wrong-password': 'Mot de passe incorrect.', 'auth/user-not-found': 'Identifiant inconnu.', 'auth/invalid-email': 'Identifiant non valide.', 'auth/too-many-requests': 'Trop d’essais : attends quelques minutes.', 'auth/network-request-failed': 'Pas de connexion internet.', 'auth/user-disabled': 'Compte désactivé.', 'auth/weak-password': 'Mot de passe trop faible.', 'auth/requires-recent-login': 'Reconnecte-toi puis recommence.', 'auth/operation-not-allowed': 'La connexion par mot de passe n’est pas activée dans Firebase (Authentication, Sign-in method, E-mail/Mot de passe).', 'auth/configuration-not-found': 'Authentication n’est pas encore activé dans Firebase.', 'permission-denied': 'Refusé par Firebase : vérifie que les règles sont publiées.', unavailable: 'Pas de connexion à la base.', 'resource-exhausted': 'Quota gratuit de Firebase atteint pour aujourd’hui : l’envoi reprendra demain.' };
const errL = e => ERR[e && e.code] || (e && e.message) || String(e);
const NET = {
  db: null, auth: null, app: null, me: null, ready: false, busy: false, err: '', users: [], stops: [], chain: Promise.resolve(), essai: 0, cree: false,
  etat() { const n = DB.out.size + (LOC.ph || []).length; if (!NET.me) return { t: '', k: '' }; if (NET.err) return { t: NET.err, k: 'e' }; if (!navigator.onLine) return { t: 'Hors connexion' + (n ? ' · ' + nf(n) + ' à envoyer' : ''), k: 'w' }; if (n) return { t: 'Envoi · ' + nf(n), k: 'w' }; return NET.ready ? { t: 'Synchronisé', k: 'g' } : { t: 'Connexion…', k: 'w' }; },
  init() {
    const c = window.SP_CONFIG.firebase, emu = window.SP_EMU; NET.app = FB.initializeApp(c); NET.auth = FB.initializeAuth(NET.app, { persistence: [FB.indexedDBLocalPersistence, FB.browserLocalPersistence, FB.browserSessionPersistence] }); NET.db = FB.initializeFirestore(NET.app, { localCache: FB.memoryLocalCache() });
    if (emu) { FB.connectAuthEmulator(NET.auth, emu.auth, { disableWarnings: true }); FB.connectFirestoreEmulator(NET.db, emu.host, emu.port); }
    FB.onAuthStateChanged(NET.auth, u => { if (NET.cree) return; u ? NET.session(u) : NET.porte(); }); addEventListener('online', () => { NET.essai = 0; NET.push(1); status(); }); addEventListener('offline', () => status());
  },
  /* compte connecté : profil gardé sur l'appareil pour ouvrir aussi sans réseau */
  session(u) {
    NET.fin(); let on = false; const go_ = m => { NET.me = m; document.body.classList.remove('noauth'); if (!on) { on = true; route(); NET.recevoir(); } status(); };
    if (LOC.me && LOC.me.uid === u.uid) go_(LOC.me); else ecranAuth('attente');
    NET.stops.push(FB.onSnapshot(FB.doc(NET.db, 'users', u.uid), { includeMetadataChanges: true }, s => {
      if (s.metadata.hasPendingWrites || (s.metadata.fromCache && !s.exists())) return; const v = s.exists() ? s.data() : null;
      if (!v || v.actif !== true) { NET.fin(); LOC.me = null; DB.loc(); return ecranAuth('refus', v ? 'Ton compte est désactivé. Demande à l’administrateur.' : 'Ce compte n’a pas de profil dans l’application. Demande à l’administrateur.'); }
      const m = { uid: u.uid, nom: String(v.nom || v.login || ''), login: String(v.login || ''), role: v.role === 'admin' ? 'admin' : 'agent' }, ch = !NET.me || NET.me.role !== m.role; LOC.me = m; DB.loc(); go_(m); if (ch && m.role === 'admin') NET.comptes();
    }, e => { if (!on) ecranAuth('refus', 'Profil non lu : ' + errL(e)); else { NET.err = errL(e); status(); } }));
    if (NET.me && NET.me.role === 'admin') NET.comptes();
  },
  comptes() { if (NET.suiviC) return; NET.suiviC = FB.onSnapshot(FB.collection(NET.db, 'users'), s => { NET.users = s.docs.map(d => ({ uid: d.id, ...d.data() })).sort((a, b) => String(a.nom).localeCompare(String(b.nom))); if (location.hash.startsWith('#parametres')) NET.revoir(); }, () => { NET.suiviC = null; }); },
  fin() { NET.stops.forEach(f => f()); NET.stops = []; if (NET.suiviC) { NET.suiviC(); NET.suiviC = null; } NET.me = null; NET.ready = false; NET.users = []; NET.err = ''; },
  async porte() { NET.fin(); if (!navigator.onLine) return ecranAuth('login', 'Pas de connexion internet : la première connexion en a besoin.'); let deja = true; try { deja = (await Promise.race([FB.getDocFromServer(FB.doc(NET.db, 'config', 'setup')), new Promise((_, ko) => setTimeout(() => ko(new Error('La base ne répond pas. Vérifie la connexion internet, et que Firestore est bien créé dans Firebase, puis recharge la page.')), 9000))])).exists(); } catch (e) { return ecranAuth('login', /permission/.test(e.code || '') ? 'Les règles Firestore ne sont pas encore publiées dans Firebase.' : errL(e)); } if (!NET.auth.currentUser) ecranAuth(deja ? 'login' : 'premier'); },

  /* réception : seulement ce qui a changé depuis la dernière fois (avec 2 minutes de marge) */
  recevoir() {
    const q = FB.query(FB.collection(NET.db, 'recs'), FB.where('s', '>', FB.Timestamp.fromMillis(Math.max(0, (LOC.s || 0) - 12e4))), FB.orderBy('s'));
    NET.stops.push(FB.onSnapshot(q, { includeMetadataChanges: true }, s => { NET.chain = NET.chain.then(() => NET.lire(s)).catch(e => { NET.err = 'Réception : ' + errL(e); status(); }); }, e => { NET.err = errL(e); NET.ready = false; status(); if (!/permission/.test(e.code || '')) setTimeout(() => { if (NET.me) { NET.err = ''; NET.recevoir(); } }, 15000); }));
  },
  async lire(s) {
    const R = [], O = []; let max = LOC.s || 0, vu = false;
    s.docChanges().forEach(c => {
      if (c.type === 'removed' || c.doc.metadata.hasPendingWrites) return; const d = c.doc.data(), ms = d.s && d.s.toMillis ? d.s.toMillis() : 0; if (ms > max) max = ms; let r; try { r = forme(JSON.parse(d.j)); } catch (e) { return; } if (!r || r.id !== c.doc.id) return;
      const o = DB.out.get(r.id), js = JSON.stringify(r), cur = DB.recs.get(r.id); DB.syn.set(r.id, js);
      if (o) { if (cur && cur.up === r.up) return; /* modifiée ici aussi : on fusionne, l'envoi suivra */ const f = merge3(o.b ? JSON.parse(o.b) : null, cop(cur), r); f.up = cur.up; o.b = js; O.push(o); DB.hist.set(r.id + '|' + cur.up, JSON.stringify(cur)); verser(cur, f); R.push(cur); vu = true; }
      else if (absorber(r)) { R.push(r); vu = true; }
    });
    if (R.length || O.length || max !== LOC.s) { LOC.s = max; await DB.tx(['recs', 'out', 'loc'], 'readwrite', ([a, b, c]) => { R.forEach(r => a.put(cop(r))); O.forEach(o => b.put(o)); c.put(cop(LOC)); }); }
    if (!s.metadata.fromCache && !NET.ready) { NET.ready = true; NET.err = ''; vu = true; NET.push(1); } status(); if (vu) { NET.revoir(); chan && chan.postMessage(1); }
  },
  /* redessine la page quand personne n'écrit */
  revoir() { clearTimeout(NET.tR); NET.tR = setTimeout(() => { if (!NET.me) return; const a = document.activeElement; if ($('#dlg').open || document.querySelector('dialog.img') || (a && a.matches('#view input,#view textarea,#view select'))) return NET.revoir(); const y = scrollY; route(); scrollTo(0, y); }, 500); },

  /* envoi */
  push(vite) { if (!ONLINE) return; clearTimeout(NET.tP); NET.tP = setTimeout(() => NET.envoyer(), vite ? 0 : 500); },
  async envoyer() {
    if (NET.busy || !NET.me || !NET.ready || !navigator.onLine || !(DB.out.size || (LOC.ph || []).length)) return status(); NET.busy = true; status();
    try {
      while ((LOC.ph || []).length) await NET.envPhoto(LOC.ph[0]);
      /* gros import de fiches nouvelles : par paquets */
      const nv = [...DB.out.values()].filter(o => !o.b && !DB.syn.has(o.id)); if (nv.length > 25) for (let i = 0; i < nv.length; i += 150) { const L = nv.slice(i, i + 150).map(o => DB.recs.get(o.id)).filter(Boolean).map(cop), b = FB.writeBatch(NET.db); L.forEach(r => b.set(FB.doc(NET.db, 'recs', r.id), NET.doc_(r))); await b.commit(); await NET.recu(L); status(); }
      for (const id of [...DB.out.keys()]) if (DB.out.has(id)) await NET.envFiche(id);
      NET.essai = 0; NET.err = '';
    } catch (e) { const c = e && e.code || ''; if (/permission|exhausted/.test(c)) NET.err = errL(e); NET.essai++; NET.tP = setTimeout(() => NET.envoyer(), Math.min(6e4, 4000 * 2 ** Math.min(NET.essai, 4))); }
    NET.busy = false; status(); if (!NET.essai && (DB.out.size || (LOC.ph || []).length)) NET.push();
  },
  doc_: r => ({ t: r.t, up: r.up, by: NET.me.uid, s: FB.serverTimestamp(), j: JSON.stringify(r) }),
  /* confirmées par le serveur : retirées de la file si elles n'ont pas changé entre-temps */
  async recu(L) { const D = [], K = []; L.forEach(r => { const js = JSON.stringify(r), cur = DB.recs.get(r.id); DB.syn.set(r.id, js); if (!cur || cur.up === r.up) { DB.out.delete(r.id); D.push(r.id); } else { const o = { id: r.id, b: js }; DB.out.set(r.id, o); K.push(o); } }); await DB.tx('out', 'readwrite', s => { D.forEach(id => s.delete(id)); K.forEach(o => s.put(o)); }); },
  async envFiche(id) {
    const o = DB.out.get(id), cur = DB.recs.get(id); if (!cur) { DB.out.delete(id); return DB.tx('out', 'readwrite', s => s.delete(id)); }
    /* deux appareils sans réseau ont pu prendre le même numéro de dossier */
    if (cur.t === 'clq' && !o.b && cur.no && DB.all('clq').some(x => x.id !== id && x.no === cur.no)) { cur.no = nextNo(DB.all('clq'), cur.no.split('-')[1]); await DB.tx('recs', 'readwrite', s => s.put(cop(cur))); }
    const ref = FB.doc(NET.db, 'recs', id), loc = cop(cur), up0 = loc.up;
    const env = await FB.runTransaction(NET.db, async tx => { const s = await tx.get(ref); let r = loc; if (s.exists()) { let d = null; try { d = forme(JSON.parse(s.data().j)); } catch (e) { /* illisible : remplacée */ } if (d && d.up !== loc.up && !(o.b && JSON.parse(o.b).up === d.up)) { r = merge3(o.b ? JSON.parse(o.b) : null, loc, d); r.up = new Date().toISOString() + '~' + Math.random().toString(36).slice(2, 6); } } tx.set(ref, NET.doc_(r)); return r; });
    if (env.up !== up0 && DB.recs.get(id) === cur && cur.up === up0) { DB.hist.set(id + '|' + up0, JSON.stringify(cur)); verser(cur, cop(env)); await DB.tx('recs', 'readwrite', s => s.put(cop(cur))); NET.revoir(); } await NET.recu([env]);
  },
  async envPhoto(id) {
    const p = await DB.tx('photos', 'readonly', (s, set) => { s.get(id).onsuccess = e => set(e.target.result); }); if (p) { try { await FB.setDoc(FB.doc(NET.db, 'photos', id), { d: p.d, w: p.w || 0, h: p.h || 0, by: NET.me.uid, at: FB.serverTimestamp() }); } catch (e) { if (!/permission/.test(e.code || '') || !(await FB.getDocFromServer(FB.doc(NET.db, 'photos', id))).exists()) throw e; } }
    LOC.ph = LOC.ph.filter(x => x !== id); await DB.loc(); status();
  },
  /* photo pas encore sur cet appareil : demandée une fois, puis gardée */
  async photo(id) { if (!ONLINE || !NET.me || !navigator.onLine) return undefined; const s = await FB.getDoc(FB.doc(NET.db, 'photos', id)); if (!s.exists()) return undefined; const d = s.data(); if (!/^data:image\/(jpeg|png|webp);base64,/.test(d.d || '')) return undefined; const p = { id, w: +d.w || 0, h: +d.h || 0, d: d.d }; await DB.putPhotos([p], 1); return p; },

  async sortir() {
    const n = DB.out.size + (LOC.ph || []).length; if (n && !confirm(`${plur(n, 'saisie')} pas encore envoyée${n > 1 ? 's' : ''}. Si tu sors maintenant, elles seront perdues. Sortir quand même ?`)) return;
    NET.fin(); await FB.signOut(NET.auth).catch(() => {}); await DB.tx(['recs', 'photos', 'out', 'loc'], 'readwrite', L => L.forEach(s => s.clear())); location.hash = ''; location.reload();
  }
};
/* reçoit une fiche plus récente sans casser la page ouverte */
function absorber(n) { const c = DB.recs.get(n.id); if (c && c.up === n.up) return false; if (c) { if (DB.hist.size > 600) DB.hist.clear(); DB.hist.set(n.id + '|' + c.up, JSON.stringify(c)); verser(c, cop(n)); } else DB.recs.set(n.id, n); return true; }
/* un autre onglet du même navigateur a changé des données */
async function relire() { const R = await DB.tx(['recs', 'out', 'loc'], 'readonly', ([a, b, c], set) => { const o = {}; set(o); a.getAll().onsuccess = e => { o.r = e.target.result; }; b.getAll().onsuccess = e => { o.o = e.target.result; }; c.get('loc').onsuccess = e => { o.l = e.target.result; }; }); let n = 0; R.r.forEach(r => { if (absorber(r)) n++; }); DB.out = new Map(R.o.map(x => [x.id, x])); if (ONLINE) DB.recs.forEach(r => { if (!DB.out.has(r.id)) DB.syn.set(r.id, JSON.stringify(r)); }); if (R.l) LOC = { ...LOC, ...R.l }; return n; }

/* ---------- écran de connexion ---------- */
function ecranAuth(k, msg) {
  document.body.classList.add('noauth'); if ($('#dlg').open) closeD(); const v = { id: '', pw: '', nom: '', keep: true }, err = h('p.err', { role: 'alert' }, msg || ''), champ = (l, key, a) => F(l, h('input', { value: v[key], ...a, oninput: e => { v[key] = e.target.value; } }));
  const envoi = fn => async e => { e.preventDefault(); const b = e.target.querySelector('button.pri'); b.disabled = true; err.textContent = ''; try { await fn(); } catch (x) { err.textContent = errL(x); } b.disabled = false; };
  const login = envoi(async () => { const l = v.id.trim().toLowerCase(); if (!l || !v.pw) throw new Error('Écris ton identifiant et ton mot de passe.'); await FB.setPersistence(NET.auth, v.keep ? FB.indexedDBLocalPersistence : FB.browserSessionPersistence); await FB.signInWithEmailAndPassword(NET.auth, mailDe(l), v.pw); });
  const premier = envoi(async () => { const l = v.id.trim().toLowerCase(), nom = v.nom.trim(); if (!nom) throw new Error('Écris ton nom.'); if (!LOGIN_RE.test(l)) throw new Error('Identifiant : 2 à 40 caractères, lettres sans accent, chiffres, point ou tiret.'); const m = pwMal(v.pw, l); if (m) throw new Error(m);
    NET.cree = true; try { let c; try { c = await FB.createUserWithEmailAndPassword(NET.auth, mailDe(l), v.pw); } catch (x) { if (x.code !== 'auth/email-already-in-use') throw x; c = await FB.signInWithEmailAndPassword(NET.auth, mailDe(l), v.pw); } const b = FB.writeBatch(NET.db); b.set(FB.doc(NET.db, 'users', c.user.uid), { nom, login: l, role: 'admin', actif: true, at: FB.serverTimestamp() }); b.set(FB.doc(NET.db, 'config', 'setup'), { owner: c.user.uid, at: FB.serverTimestamp() }); await b.commit(); NET.cree = false; NET.session(c.user); } finally { NET.cree = false; } });
  const logo = h('img', { src: LOGO0.data, alt: 'IMACAB', style: 'width:190px;align-self:center' });
  view(h('div.auth', h('div.panel', logo, h('h1', { style: 'text-align:center' }, 'Suivi Process'),
    k === 'attente' ? h('p.mut', { style: 'text-align:center' }, 'Connexion…') : k === 'refus' ? [err, h('button', { type: 'button', onclick: () => FB.signOut(NET.auth) }, 'Changer de compte')] :
    k === 'premier' ? h('form', { onsubmit: premier, novalidate: true }, h('p.mut', { style: 'margin:0' }, 'Première installation : crée le compte administrateur. Tu créeras ensuite les comptes des agents dans Paramètres.'), champ('Ton nom', 'nom', { autocomplete: 'name' }), champ('Identifiant', 'id', { autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', placeholder: 'ex : a.nom' }), champ('Mot de passe (8 caractères, lettres et chiffres)', 'pw', { type: 'password', autocomplete: 'new-password' }), err, h('button.pri', { type: 'submit' }, 'Créer le compte administrateur')) :
    h('form', { onsubmit: login, novalidate: true }, champ('Identifiant', 'id', { autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false' }), champ('Mot de passe', 'pw', { type: 'password', autocomplete: 'current-password' }), h('label.small', { style: 'display:flex;gap:8px;align-items:center' }, h('input', { type: 'checkbox', checked: true, onchange: e => { v.keep = e.target.checked; } }), 'Rester connecté sur cet appareil'), err, h('button.pri', { type: 'submit' }, 'Se connecter'), h('p.small.mut', { style: 'margin:0' }, 'Mot de passe oublié : demande à l’administrateur.')))));
  status();
}

/* ---------- paramètres : mon compte, comptes des agents, installation sur le téléphone ---------- */
function panneauxCompte() {
  if (!ONLINE || !NET.me) return []; const m = NET.me, o = { a: '', b: '' }, e1 = h('p.small', { role: 'status', style: 'margin:0' }), pw = (l, k, ac) => F(l, h('input', { type: 'password', autocomplete: ac, oninput: e => { o[k] = e.target.value; } }));
  const chg = async ev => { ev.preventDefault(); const f = ev.target; e1.className = 'err'; const x = pwMal(o.b, m.login); if (x) { e1.textContent = x; return; } try { const u = NET.auth.currentUser; await FB.reauthenticateWithCredential(u, FB.EmailAuthProvider.credential(u.email, o.a)); await FB.updatePassword(u, o.b); f.reset(); e1.className = 'small'; e1.textContent = 'Mot de passe changé.'; } catch (x2) { e1.textContent = errL(x2); } };
  const P = [h('div.g2.mt', h('section.panel', h('h2', 'Mon compte'), h('p', h('b', m.nom), ` · ${m.login} · ${m.role === 'admin' ? 'administrateur' : 'agent'}`), h('button', { type: 'button', id: 'sortir', onclick: () => NET.sortir() }, 'Se déconnecter'), h('details', { style: 'margin-top:14px' }, h('summary', 'Changer mon mot de passe'), h('form.lin', { onsubmit: chg, style: 'margin-top:10px' }, pw('Mot de passe actuel', 'a', 'current-password'), pw('Nouveau mot de passe', 'b', 'new-password'), e1, h('button.pri', { type: 'submit', style: 'justify-self:start' }, 'Changer')))),
    h('section.panel', h('h2', 'Sur le téléphone et le PC'), window.SuiviAndroid ? h('p', 'Tu utilises l’application Android. Elle se met à jour toute seule.') : [h('p', h('a.btn.pri', { href: 'apk/suivi-process-imacab.apk', download: true }, 'Télécharger l’application Android (APK)')), h('p.small', h('b', 'iPhone : '), 'ouvre cette page dans Safari, bouton Partager, puis « Sur l’écran d’accueil ».'), h('p.small', h('b', 'PC : '), 'ouvre cette page dans Chrome ou Edge, puis l’icône « Installer » dans la barre d’adresse.')], h('p.small.mut', { style: 'margin:0' }, `Version ${(window.SP_VER || {}).v || '–'}. Les mises à jour arrivent seules, sans rien réinstaller.`)))];
  if (m.role === 'admin') P.push(comptesPanel()); return P;
}
function comptesPanel() {
  const n = { nom: '', id: '', pw: '', role: 'agent' }, err = h('p.err', { role: 'status' }), cl = h('input', { value: '', autocapitalize: 'none', spellcheck: 'false', autocomplete: 'off', oninput: e => { n.id = e.target.value; e.target.dataset.t = 1; } });
  const creer = async ev => {
    ev.preventDefault(); const l = n.id.trim().toLowerCase(), nom = n.nom.trim(), b = ev.target.querySelector('button.pri'); err.className = 'err'; if (!nom) { err.textContent = 'Écris le nom de l’agent.'; return; } if (!LOGIN_RE.test(l)) { err.textContent = 'Identifiant : 2 à 40 caractères, lettres sans accent, chiffres, point ou tiret.'; return; } const x = pwMal(n.pw, l); if (x) { err.textContent = x; return; } b.disabled = true; let sec = null;
    try { /* une deuxième connexion crée le compte sans déconnecter l'administrateur */
      sec = FB.initializeApp(window.SP_CONFIG.firebase, 'creation-' + Date.now()); const sa = FB.initializeAuth(sec, { persistence: FB.inMemoryPersistence }); if (window.SP_EMU) FB.connectAuthEmulator(sa, window.SP_EMU.auth, { disableWarnings: true }); let c;
      try { c = await FB.createUserWithEmailAndPassword(sa, mailDe(l), n.pw); } catch (y) { const ferme = y.code === 'auth/admin-restricted-operation'; if (!ferme && y.code !== 'auth/email-already-in-use') throw y; try { c = await FB.signInWithEmailAndPassword(sa, mailDe(l), n.pw); } catch (z) { throw new Error(ferme ? `La création de comptes est fermée dans Firebase. Ajoute d’abord l’utilisateur dans la console (Authentication, Users, Add user) : e-mail « ${mailDe(l)} », le même mot de passe, puis reclique ici.` : 'Cet identifiant existe déjà avec un autre mot de passe. Supprime l’utilisateur dans la console Firebase (Authentication), puis recrée le compte ici.'); } }
      await FB.setDoc(FB.doc(NET.db, 'users', c.user.uid), { nom, login: l, role: n.role, actif: true, at: FB.serverTimestamp() }); dialog('Compte créé', [h('p', 'Donne ces informations à ', h('b', nom), ' :'), h('p', 'Identifiant : ', h('b', l), h('br'), 'Mot de passe : ', h('b', n.pw)), h('p.small.mut', 'Le mot de passe ne sera plus affiché.')]); route.reste = 1;
    } catch (y) { err.textContent = errL(y); } finally { b.disabled = false; if (sec) { FB.signOut(FB.getAuth(sec)).catch(() => {}); FB.deleteApp(sec).catch(() => {}); } }
  };
  const chg = (u, v) => FB.updateDoc(FB.doc(NET.db, 'users', u.uid), v).then(() => toast('Compte mis à jour'), e => toast(errL(e), 1));
  return h('section.panel.mt', h('h2', 'Comptes'), h('p.small.mut', 'Chaque personne a son identifiant. Un compte désactivé ne voit plus rien, ses saisies restent.'), table(['Nom', 'Identifiant', 'Rôle', 'État', ''], NET.users.map(u => { const moi = u.uid === NET.me.uid; return h('tr', h('td', h('b', u.nom || '')), h('td', u.login || ''), h('td', moi ? 'Administrateur (toi)' : sel({ r: u.role === 'admin' ? 'admin' : 'agent' }, 'r', [['agent', 'Agent'], ['admin', 'Administrateur']], e => chg(u, { role: e.target.value }), { 'aria-label': 'Rôle de ' + u.nom, style: 'min-width:150px' })), h('td', u.actif === true ? bdg('✓ Actif', 'g') : bdg('Désactivé', 'a')), h('td', moi ? '' : h('button.sm', { type: 'button', onclick: () => chg(u, { actif: u.actif !== true }) }, u.actif === true ? 'Désactiver' : 'Réactiver'))); })),
    h('h3', { style: 'margin-top:18px' }, 'Nouveau compte'), h('form', { id: 'nc', onsubmit: creer, novalidate: true }, h('div.fs', F('Nom', h('input', { autocomplete: 'off', oninput: e => { n.nom = e.target.value; if (!cl.dataset.t) cl.value = n.id = n.nom.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '.').replace(/[^a-z0-9._-]/g, ''); } })), F('Identifiant', cl), F('Mot de passe', h('input', { autocomplete: 'off', oninput: e => { n.pw = e.target.value; } })), F('Rôle', sel(n, 'role', [['agent', 'Agent'], ['admin', 'Administrateur']]))), err, h('button.pri', { type: 'submit' }, 'Créer le compte')));
}

/* ---------- mises à jour automatiques (site, PC installé et téléphone) ---------- */
const MAJ = {
  neuf: '', async voir() {
    if (!window.SP_VER || !navigator.onLine || location.protocol === 'file:') return; let j; try { const r = await fetch('version.json?' + Date.now(), { cache: 'no-store' }); if (!r.ok) return; j = await r.json(); } catch (e) { return; }
    const A = window.SuiviAndroid; if (A && j.apk && A.version && A.version() < j.apk) { const b = $('#maj'); b.hidden = false; b.replaceChildren('Nouvelle version de l’application Android. ', h('a', { href: j.apkUrl || 'apk/suivi-process-imacab.apk' }, 'Télécharger')); }
    if (j.v && j.v !== window.SP_VER.v) { MAJ.neuf = j.v; MAJ.poser(); }
  },
  /* recharge dès que personne n'écrit : aucune saisie ouverte n'est coupée */
  async poser() {
    clearTimeout(MAJ.t); if (!MAJ.neuf) return; const a = document.activeElement, occupe = $('#dlg').open || document.querySelector('dialog.img') || (a && a.matches('input,textarea,select') && !document.body.classList.contains('noauth')) || NET.busy; let deja = null; try { deja = sessionStorage.getItem('maj'); } catch (e) { /* privé */ }
    if (occupe) { MAJ.t = setTimeout(MAJ.poser, 5000); return; } if (deja === MAJ.neuf) { MAJ.t = setTimeout(() => { try { sessionStorage.removeItem('maj'); } catch (e) { /* privé */ } MAJ.voir(); }, 12e4); return; }
    try { sessionStorage.setItem('maj', MAJ.neuf); const r = await navigator.serviceWorker?.getRegistration(); if (r) await r.update(); } catch (e) { /* on recharge quand même */ } location.reload();
  },
  init() {
    if (!window.SP_VER || location.protocol === 'file:') return; try { if (sessionStorage.getItem('maj') === window.SP_VER.v) { sessionStorage.removeItem('maj'); setTimeout(() => toast('Application mise à jour'), 1200); } } catch (e) { /* privé */ }
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {}); setInterval(MAJ.voir, 10 * 6e4); addEventListener('online', MAJ.voir); document.addEventListener('visibilitychange', () => { if (!document.hidden) MAJ.voir(); }); setTimeout(MAJ.voir, 1500);
  }
};
