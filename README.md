# Suivi Process IMACAB

Application web et Android pour l'agent process : claquages XDV, sparks XDV, production CERT, plan d'action, tableau de bord et rapports PowerPoint / Excel.

- **Site** : https://mezanass1997-commits.github.io/suivi-process-imacab/
- **Android** : https://mezanass1997-commits.github.io/suivi-process-imacab/apk/suivi-process-imacab.apk
- Connexion par identifiant et mot de passe. Les comptes sont créés par l'administrateur dans Paramètres.
- Les saisies se font aussi sans réseau : elles partent dès que le réseau revient.
- Aucune donnée de l'usine n'est dans ce dépôt : tout est dans Firebase, protégé par `firestore.rules`.

## Mises à jour

Modifier `src/`, puis `node tools/build.js`, puis pousser sur `main`. Le site, les PC et les téléphones prennent la nouvelle version seuls (`version.json` est vérifié à l'ouverture, au retour sur l'application et toutes les 10 minutes). L'APK ouvre le site : il n'est à refaire que si `android/` change (augmenter `versionCode` et `android/version.json`).

## Installation (une seule fois)

1. Firebase : projet, Authentication (E-mail/Mot de passe), Firestore, règles de `firestore.rules`, application Web.
2. Mettre la configuration dans `src/config.js`, puis `node tools/build.js`.
3. GitHub : Settings, Pages, branche `main`, dossier `/ (root)`.
4. Ouvrir le site : le premier compte créé devient administrateur. Ensuite fermer l'inscription dans Firebase (Authentication, Settings, User actions).

## Tests

`firebase emulators:start --project demo-sp --only auth,firestore`, puis `node tests/enligne.js <dossier captures>` (Playwright).

Bibliothèques dans `src/lib` : Firebase JS SDK 13.5.1 (Apache-2.0), PptxGenJS 4.0.1 (MIT), SheetJS CE 0.18.5 (Apache-2.0).
