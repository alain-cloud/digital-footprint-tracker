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

La validation d’une adresse personnelle par Entrée ou Rechercher envoie l’adresse complète au [service gratuit XposedOrNot](https://xposedornot.com/api_doc) depuis le navigateur. Aucune requête pendant la frappe. Le fournisseur reçoit l’adresse dans le chemin de la requête et peut la journaliser. Aucune preuve de propriété. Le navigateur rapproche les identifiants retournés du catalogue public XposedOrNot, téléchargé sans adresse. Les fiches affichent les catégories déclarées pour l’incident et des recommandations locales. Elles ne contiennent aucune valeur divulguée. Les incidents du domaine sont présentés séparément. Une indisponibilité reste un état inconnu.

La comparaison au [catalogue public Have I Been Pwned](https://haveibeenpwned.com/API/v3) démarre également sur le domaine de messagerie, localement. Un incident sur un domaine ne prouve pas une fuite personnelle. Les facteurs positifs valent 30, 25, 20, 15 et 10 points. Les inconnues alimentent la borne haute. Les résultats restent indicatifs.

## Mes comptes

Depuis #inventory, saisir une adresse et choisir les messages reçus (.eml) ou un export .mbox décompressé. Aucun accès au compte mail ni envoi de messages. Le module fonctionne indépendamment du contrôle de fuites. Le traitement dans un Web Worker sélectionne les en-têtes correspondant à l’adresse et classe les objets anglais ou français. Les corps de messages et pièces jointes ne servent pas à la détection. La liste s’efface en quittant la page ou sur demande.

Les résultats sont des indices. Un message transféré, un expéditeur falsifié, un ancien compte ou une réinitialisation demandée par erreur peuvent produire un faux positif. Les alias, messages supprimés, sujets non reconnus et formats non pris en charge peuvent manquer.

Le répertoire local public/removal.json contient les noms, domaines, difficultés et liens HTTPS du [répertoire JustDeleteMe](https://github.com/jdm-contrib/jdm), sous [licence MIT](public/JustDeleteMe-LICENSE.txt). Un lien peut mener à une page d’aide ou nécessiter une connexion. Pour un expéditeur sans fiche, le lien ouvre la recherche générale. Les liens ne sont jamais extraits des messages. Aucune suppression automatique.

## Analyse directe de Gmail

La page dédiée `/gmail/` utilise Google Identity Services et l’autorisation restreinte `gmail.metadata`. Elle liste les messages hors spam et corbeille et demande uniquement les libellés, les en-têtes From, Subject, Date et l’adresse du profil pour éviter de mélanger deux sessions. Les éléments envoyés et brouillons sont ignorés lors du classement. Aucun corps ou fichier joint n’est demandé. Aucune modification Gmail. Gmail ne reçoit aucune action de fermeture de compte.

Les résultats et la progression restent en mémoire dans cet onglet. L’analyse peut être interrompue puis reprise avec le même compte après une nouvelle autorisation. Effacer termine la session locale. Pour retirer l’autorisation côté Google, utiliser [les connexions du compte](https://myaccount.google.com/connections). La page ne contacte ni les services de recherche de fuites ni un fournisseur d’IA.

Pour activer l’intégration sur un déploiement, activer Gmail API dans un projet dédié, configurer l’écran de consentement avec les utilisateurs de test et créer un client Web avec l’origine JavaScript exacte (ici https://alain-cloud.github.io). Définir la variable de dépôt GitHub PUBLIC_GOOGLE_CLIENT_ID avec l’identifiant public du client, puis relancer le workflow Pages. Ne jamais déposer de secret ou de jeton. L’absence de configuration laisse la connexion désactivée. Le mode test ne permet pas de proposer ce service à tous les visiteurs. Voir [les autorisations Gmail](https://developers.google.com/workspace/gmail/api/auth/scopes) et [les quotas](https://developers.google.com/workspace/gmail/api/reference/quota).
