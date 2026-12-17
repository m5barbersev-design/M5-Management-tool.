# Carte de fidélité WhatsApp pour commerces de proximité

Système de fidélité **gratuit**, sans application à installer, construit avec Google Sheets, Google Forms, Google Apps Script et WhatsApp.

## Ce que ça fait

- **Inscription par QR code** : le client scanne le QR du salon et remplit un formulaire (prénom, numéro WhatsApp, code parrain facultatif).
- **Carte à tampons** : 1 coupe = 1 tampon. À 10 tampons, une coupe est offerte. Le client consulte sa carte sur une page web.
- **Relance des clients absents** : après 15 jours sans visite, le client apparaît dans la liste « À relancer » avec un bouton WhatsApp et un message prêt à envoyer.
- **Parrainage** : chaque client a un code. Quand son filleul fait sa première coupe, les deux gagnent 1 tampon.
- **Page admin pour téléphone** : rechercher un client, ajouter un tampon, offrir une coupe, relancer, envoyer sa carte.

> L'envoi de messages WhatsApp automatiques passe par l'API payante de Meta. Ici, la relance est semi-manuelle : un clic ouvre WhatsApp avec le message déjà écrit.

## Fonctionnement

| Élément | Rôle |
|---|---|
| Google Forms | Inscription des clients |
| Google Sheets | Base de données (clients, visites, réglages) |
| Google Apps Script | Logique, page admin, page carte client |
| WhatsApp (liens `wa.me`) | Relances, envoi de la carte, partage du parrainage |

## Installation

### 1. Créer le Google Sheet

Créez un fichier avec 3 onglets, aux noms exacts :

**`Clients`** (ligne 1) :
`ID | Prénom | WhatsApp | Inscrit le | Tampons | Dernière visite | Code parrain | Parrainé par | Récompenses`

**`Visites`** (ligne 1) : `Date | ID client | Salon`

**`Réglages`** (colonne A = nom, colonne B = valeur) :

| Clé | Exemple | Rôle |
|---|---|---|
| `tampons_requis` | 10 | Tampons pour une coupe offerte |
| `tampons_par_coupe` | 1 | Tampons par visite |
| `relance_jours` | 15 | Jours d'absence avant relance |
| `bonus_parrainage` | 1 | Tampons bonus par parrainage |
| `nom_salon` | Mon salon | Nom affiché |
| `cle_admin` | une phrase longue et secrète | Protège la page admin |
| `lien_formulaire` | lien court du formulaire | Utilisé pour le parrainage |
| `indicatif_defaut` | indicatif du pays, sans + | Complète les numéros saisis sans indicatif |
| `msg_relance` | `{prenom}, ton dégradé repousse...` | Message de relance (facultatif) |

### 2. Créer le formulaire

Un Google Form avec 3 questions : **Prénom**, **Numéro WhatsApp**, **Code parrain** (facultatif). Reliez-le au Sheet (Réponses → Lier à Sheets).

### 3. Installer le script

1. Dans le Sheet : **Extensions → Apps Script**.
2. Collez le contenu de `Code_fidelite.js` dans `Code.gs` et enregistrez.
3. Exécutez la fonction `installerDeclencheur` (une seule fois) et autorisez l'accès.
4. **Déployer → Nouveau déploiement → Application Web** : exécuter en tant que *Moi*, accès *Tout le monde*.
5. Copiez l'URL qui finit par `/exec`.

### 4. Utiliser

- **Page admin** : `URL/exec?page=admin&key=VOTRE_CLE` (à ajouter à l'écran d'accueil du téléphone, à garder privée).
- **Page carte client** : `URL/exec` (le client entre son numéro) ou le lien personnel envoyé depuis la page admin.
- **QR code du salon** : un QR code pointant vers le lien du formulaire, imprimé au comptoir.

## Mettre à jour le script

Après toute modification : **Déployer → Gérer les déploiements → Modifier → Nouvelle version**.

## Sécurité

- Ne publiez jamais votre `cle_admin` ni votre lien admin : la clé est stockée dans le Sheet, pas dans le code.
- La page carte affiche le prénom et les tampons à qui connaît le numéro de téléphone.
- Informez les clients qu'ils acceptent de recevoir des rappels du salon sur WhatsApp (mention dans le formulaire).

## Feuille de route

- [ ] Envoi automatique des relances via l'API WhatsApp Business
- [ ] Carte Apple Wallet / Google Wallet
- [ ] Statistiques : taux de retour, clients perdus, parrainages
- [ ] Gestion de plusieurs salons
