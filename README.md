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

## Recherche étendue

Le panneau « Élargir la recherche » ajoute 17 connecteurs facultatifs aux 3 services de départ. Le total de 20 compte séparément les communautés Stack Exchange et les langues de Wikipédia. Consultez src/sources.ts pour les formats acceptés. Chaque service coché compatible reçoit la requête. Les liens externes nécessitent un clic. Les quotas, homonymes, index incomplets et changements de plateforme limitent les résultats. Le tri Fuse.js mesure une ressemblance de texte. Une référence retenue reste une sélection humaine, sans validation automatique de l’identité.

Le plan personnel mémorise uniquement cinq cases dans le navigateur. Les alertes par courriel relèvent des fournisseurs externes. Le justificatif et sa date sont contrôlés localement, la confirmation appartient à l’émetteur. PDF.js lit 10 pages maximum sans OCR. Les documents ne sont pas inclus dans les exports. La synthèse expérimentale utilise Summarizer quand le navigateur et la langue le permettent, sinon elle affiche les effectifs. Un modèle peut nécessiter un téléchargement. Vérifiez le résumé avec les sources.

Le test facultatif des API utilise LIVE=http://127.0.0.1:4327/digital-footprint-tracker/ npm run e2e après compilation. Le contrôle hebdomadaire utilise des requêtes génériques.

- [PDF.js](https://mozilla.github.io/pdf.js/)
- [Fuse.js](https://www.fusejs.io/)
- [Summarizer](https://developer.chrome.com/docs/ai/summarizer-api)

## Bilan e-mail

La barre principale redirige une adresse vers le bilan privé. Le site ne lui envoie pas de code. Pour vérifier localement la capacité d’envoi, envoyer à soi-même un message de test avec l’objet aléatoire présenté puis charger le fichier reçu sous 15 minutes. Le site lit les en-têtes dans les 64 premiers Kio des fichiers EML de 5 Mo maximum. Google Public DNS reçoit uniquement le nom DNS de la clé (sélecteur et domaine) et l’adresse IP du navigateur. Les messages ne sont pas enregistrés.

Le contrôle Web Crypto porte sur les en-têtes DKIM From, To et Subject signés en RSA-SHA256 par le domaine exact. Pas de validation du corps, de certification d’identité ou de preuve d’accès en réception. Le résultat local ne doit jamais servir à autoriser un accès. Un message interne non signé, une signature déléguée ou un objet réencodé peuvent empêcher le contrôle.

L’autoévaluation facultative reste explicitement non vérifiée. Le score additionne les réponses positives (30, 25, 20, 15, 10). Les inconnues alimentent seulement la borne haute. Les domaines saisis sont comparés localement au [catalogue public de Have I Been Pwned](https://haveibeenpwned.com/API/v3) en écartant les incidents non vérifiés ou fabriqués. Les correspondances ne prouvent pas l’exposition d’une adresse. Le bouton d’impression permet de conserver le rapport sur son appareil.
