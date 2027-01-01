# Digital Footprint Tracker

[Ouvrir le site](https://alain-cloud.github.io/digital-footprint-tracker/) · [English](https://alain-cloud.github.io/digital-footprint-tracker/en/)

Application statique Astro et TypeScript. Les composants interactifs utilisent le DOM natif. Aucun serveur applicatif ni jeton à configurer.

- Nom public → GitHub et Crossref
- @pseudo → dépôts GitHub et articles DEV
- URL de profil GitHub → dépôts publics

Les sources reçoivent directement votre recherche et votre IP. Le site ne conserve pas les requêtes. Les services tiers appliquent leurs propres politiques et quotas. Respectez le consentement des personnes. Les liens ne prouvent pas une identité. La comparaison utilise une liste limitée de mots-clés dans les titres et langages affichés. Les rapports restent locaux. Le PDF simplifie les caractères hors alphabet latin. L’interface seule peut fonctionner hors ligne.

## Développement

Node 24. Exécuter dans l’ordre

```sh
npm ci
npm run lint
npm test
npm run build
npx playwright install chromium
npm run e2e
npx astro preview
```

Le chemin de base est /digital-footprint-tracker/. Le workflow Pages publie main après les tests et atteste le manifeste SHA256SUMS. Pour vérifier une copie du dossier publié

```sh
gh attestation verify SHA256SUMS --repo alain-cloud/digital-footprint-tracker
shasum -a 256 -c SHA256SUMS
```

Surveillance hebdomadaire des points d’accès publics. Aucun rapport individuel dans les issues. Pour signaler un problème, utiliser une requête fictive et masquer les données personnelles.
