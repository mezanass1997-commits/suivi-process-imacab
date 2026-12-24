/* node tools/build.js                  -> le site : index.html, app/, sw.js, version.json, manifest (à la racine du dépôt, pour GitHub Pages)
   node tools/build.js --hors fichier    -> un seul fichier HTML sans internet ni compte (données dans le navigateur)
   node tools/build.js --emu dossier     -> le site relié à l'émulateur Firebase local (tests) */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), R = path.join(__dirname, '..'), S = path.join(R, 'src'), rd = f => fs.readFileSync(path.join(S, f), 'utf8');
const opt = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; }, sha = (s, e = 'hex') => crypto.createHash('sha256').update(s, 'utf8').digest(e);
const APP = '(() => {\n' + ['core.js', 'logo.js', 'ui.js', 'sync.js', 'viz.js', 'clq.js', 'spk.js', 'cert.js', 'dash.js', 'rapport.js', 'main.js'].map(rd).join('\n') + '\n})();';
const LIB = { 'xlsx.js': rd('lib/xlsx.mini.min.js'), 'pptx.js': rd('lib/pptxgen.bundle.js'), 'firebase.js': rd('lib/firebase.js') }, css = rd('style.css');
if (opt('--hors')) {
  const safe = s => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--'), P = [LIB['xlsx.js'], LIB['pptx.js'], APP].map(safe);
  const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src ${P.map(p => "'sha256-" + sha(p, 'base64') + "'").join(' ')}; style-src 'unsafe-inline'; img-src data: blob:; connect-src blob: data:; base-uri 'none'; form-action 'none'">`;
  const h = rd('index.html').replace('<!--TETE-->', () => csp).replace('<!--CSS-->', () => '<style>\n' + css + '</style>').replace('<!--JS-->', () => P.map(p => '<script>' + p + '</script>').join('\n')); fs.mkdirSync(path.dirname(opt('--hors')), { recursive: true }); fs.writeFileSync(opt('--hors'), h); console.log(opt('--hors'), Math.round(h.length / 1024) + ' Ko'); process.exit(0);
}
const emu = opt('--emu'), OUT = emu || R, conf = emu ? "window.SP_CONFIG={firebase:{apiKey:'demo',authDomain:'demo-sp.firebaseapp.com',projectId:'demo-sp',appId:'1:1:web:1'}};window.SP_EMU={auth:'http://127.0.0.1:9099',host:'127.0.0.1',port:8080};" : rd('config.js');
const apk = JSON.parse(fs.readFileSync(path.join(R, 'android', 'version.json'), 'utf8'));
const F = { 'app/style.css': css, 'app/config.js': conf, 'app/firebase.js': LIB['firebase.js'], 'app/app.js': APP, 'app/xlsx.js': LIB['xlsx.js'], 'app/pptx.js': LIB['pptx.js'] }, V = {}; Object.entries(F).forEach(([k, v]) => { V[k] = k + '?v=' + sha(v).slice(0, 10); });
/* la version change dès qu'un fichier change (ou avec --v pour les tests) */
const ver = opt('--v') || sha(Object.values(V).join() + rd('index.html') + fs.readFileSync(__filename, 'utf8')).slice(0, 8), tete = `window.SP_VER=${JSON.stringify({ v: ver })};window.SP_LIBS=${JSON.stringify({ XLSX: V['app/xlsx.js'], PptxGenJS: V['app/pptx.js'] })};if(window.top!==window.self)document.documentElement.style.display='none';`;
F['app/tete.js'] = tete; V['app/tete.js'] = 'app/tete.js?v=' + ver;
const cn = "https://*.googleapis.com" + (emu ? ' http://127.0.0.1:9099 http://127.0.0.1:8080' : '');
const head = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' data: blob: ${cn}; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer"><meta name="theme-color" content="#0f172a"><meta name="robots" content="noindex">
<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="img/icon-180.png"><meta name="apple-mobile-web-app-title" content="Suivi Process"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black">`;
F['index.html'] = rd('index.html').replace('<!--TETE-->', () => head).replace('<!--CSS-->', () => `<link rel="stylesheet" href="${V['app/style.css']}">`).replace('<!--JS-->', () => ['tete', 'config', 'firebase', 'app'].map(n => `<script src="${V[`app/${n}.js`]}"></script>`).join('\n'));
F['version.json'] = JSON.stringify({ v: ver, apk: apk.code, apkUrl: 'apk/suivi-process-imacab.apk' }) + '\n';
F['sw.js'] = rd('sw.js').replace('__V__', ver).replace('__L__', () => JSON.stringify(['./', 'manifest.webmanifest', 'img/icon-192.png', ...Object.values(V)]));
F['manifest.webmanifest'] = JSON.stringify({ name: 'Suivi Process IMACAB', short_name: 'Suivi Process', description: 'Claquages, sparks, production CERT, plan d’action et rapports.', lang: 'fr', start_url: './', scope: './', display: 'standalone', background_color: '#f1f5f9', theme_color: '#0f172a', icons: [{ src: 'img/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'img/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'img/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] }, null, 1) + '\n';
Object.entries(F).forEach(([k, v]) => { const f = path.join(OUT, k); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, v); });
if (emu) { fs.cpSync(path.join(R, 'img'), path.join(OUT, 'img'), { recursive: true }); }
console.log('site', OUT, 'version', ver);
