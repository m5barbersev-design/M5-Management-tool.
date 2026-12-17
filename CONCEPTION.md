# Conception du système de fidélité M5

Ce document garde la trace des décisions prises pendant la conception.

## 1. Point de départ

Une vidéo Instagram présentait un outil de fidélité pour coiffeurs-barbiers :

1. **Carte de fidélité digitale** : le client scanne un QR code, la carte arrive sur son téléphone, 1 tampon par coupe, coupe offerte à 10 tampons.
2. **Relance automatique** : un client absent depuis X jours reçoit un message personnalisé avec son prénom.
3. **Parrainage** : chaque client a un lien ou un code, et le parrain et le filleul gagnent des tampons.

Objectif : **reproduire l'outil**, pas la vidéo.

## 2. Contraintes posées

- Aucune application à développer ni à installer pour le client.
- Côté client, tout passe par **WhatsApp**.
- **Budget zéro** : aucun abonnement, aucun outil payant.
- L'équipe n'a pas de compétences en développement : mise en place pas à pas.
- L'administrateur utilise **un téléphone**.

## 3. Options étudiées

| Option | Verdict |
|---|---|
| WhatsApp Business API + outil sans code + Airtable + Make | Fonctionnel mais payant (messages facturés à l'unité, abonnements) : écarté pour le démarrage |
| Application web (PWA) sur mesure | Coût de développement élevé : reportée |
| **Google Sheets + Google Forms + Apps Script + liens WhatsApp** | **Retenu : gratuit et simple** |
| Airtable à la place de Google Forms | Écarté : limites du plan gratuit, pas de pages web scriptées |

Limite assumée : l'envoi automatique de messages WhatsApp passe par l'API officielle payante. Les astuces non officielles risquent de faire bannir le numéro. La relance est donc **semi-manuelle** : un clic ouvre WhatsApp avec le message déjà écrit.

## 4. Règles validées

- 1 coupe = 1 tampon
- 1 parrainage = 1 tampon (pour le parrain et le filleul, à la première coupe du filleul)
- Récompense à 10 tampons (coupe offerte)
- Relance après **15 jours** d'absence

## 5. Architecture

- **Google Form** : inscription du client (prénom, numéro WhatsApp, code parrain facultatif), accessible par QR code.
- **Google Sheet** : onglets `Clients`, `Visites`, `Réglages`.
- **Google Apps Script** :
  - crée automatiquement le client à chaque inscription (ID, code parrain) ;
  - page **admin** pour téléphone : recherche, ajout de tampon, coupe offerte, relance, envoi de la carte ;
  - page **carte client** : tampons, code de parrainage, partage WhatsApp.
- **WhatsApp** : liens `wa.me` avec message prérempli (relance, envoi de la carte, parrainage).

## 6. Parcours client

1. Il scanne le QR du salon et remplit le formulaire.
2. Il reçoit le lien de sa carte par WhatsApp (envoyé depuis la page admin).
3. À chaque coupe, l'admin ajoute un tampon ; le client voit sa carte se remplir.
4. À 10 tampons, une coupe offerte est disponible.
5. Après 15 jours d'absence, l'admin le relance en un clic.
6. Il partage son code de parrainage à ses amis.

## 7. Plan de mise en place

1. Fixer les règles (fait)
2. Créer le Google Sheet et ses onglets
3. Créer le formulaire et le lier au Sheet
4. Installer le script, le déclencheur et publier l'application web
5. Tester (faux clients, tampon, parrainage)
6. Lancer dans un premier salon avec QR code imprimé et pitch aux coiffeurs
7. Mesurer : taux de retour, clients relancés qui reviennent, parrainages

## 8. Évolutions possibles

- Envoi automatique des relances via l'API WhatsApp Business, financé par les premiers salons payants
- Cartes Apple Wallet et Google Wallet
- Statistiques de rétention
- Gestion de plusieurs salons et facturation
