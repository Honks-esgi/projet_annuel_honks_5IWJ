# DESIGN — Honks Mobile

**Date :** 2026-06-02  
**Statut :** Validé  
**Périmètre :** Application mobile uniquement (iOS + Android)  
**Stack :** React Native + Expo 54 + expo-router

---

## 1. Identité visuelle

### Palette de couleurs

| Token | Valeur | Usage |
|---|---|---|
| `background` | `#12131A` | Fond principal |
| `surface` | `#1C1D2B` | Cartes, modales, inputs |
| `surface-raised` | `#25273A` | Éléments surélevés, hover, états actifs |
| `accent` | `#FFE600` | CTA, alertes, éléments actifs — couleur signature Honks |
| `accent-dim` | `#FFE60015` | Fond accent subtil (badges, gradients, highlights) |
| `accent-border` | `#FFE60040` | Bordures accent atténuées |
| `text-primary` | `#FFFFFF` | Corps de texte principal |
| `text-secondary` | `#5A5C72` | Labels, métadonnées, placeholders |
| `text-on-accent` | `#12131A` | Texte sur fond jaune |
| `success` | `#4ADE80` | Statut ONLINE, session active |
| `warning` | `#FB923C` | Statut AWAY, expiration proche (< 5 min) |
| `danger` | `#F87171` | BLOCKED, session annulée, actions destructives |
| `border` | `#2E3048` | Séparateurs, contours |

**Direction visuelle :** Noir nuit × Jaune signal. Le jaune `#FFE600` est le "Honk" incarné visuellement — urgence immédiate, panneaux danger, klaxon visuel.

### Typographie

| Token | Famille | Grammage | Usage |
|---|---|---|---|
| `font-display` | **Syne** | 800 | Titres d'écrans, CTA principaux, headers |
| `font-body` | **Syne** | 400 / 500 | Corps de texte, descriptions |
| `font-mono` | **IBM Plex Mono** | 400 / 600 | Labels uppercase, badges, statuts, timestamps, compteurs |

Syne apporte une énergie editorial bold. IBM Plex Mono assure la lisibilité des données techniques (timers, statuts, identifiants).

### Espacements — base 4px

`4` `8` `12` `16` `24` `32` `48`

### Border radius

| Token | Valeur | Usage |
|---|---|---|
| `radius-sm` | `6px` | Badges, chips, petits éléments |
| `radius-md` | `10px` | Cartes, inputs, boutons |
| `radius-lg` | `16px` | Bottom sheets, modales |
| `radius-xl` | `24px` | Écrans, grandes cartes |
| `radius-full` | `9999px` | Avatars, pill buttons, dots |

### Iconographie

**Bibliothèque :** Phosphor Icons — style outlined, stroke 1.5px. Pas d'emojis.

---

## 2. Composants réutilisables

### Navigation
- **`BottomTabBar`** — 5 onglets : Accueil, Amis, Jeux, Honks, Paramètres. Onglet actif : icône + label en `accent`. Badge de notification (fond `accent`, texte `text-on-accent`) sur Honks et Amis.

### Boutons
- **`ButtonPrimary`** — fond `accent`, texte `text-on-accent`, Syne 800, `radius-md`. Usage : actions principales (HONK BACK, SE CONNECTER, ENVOYER LE HONK).
- **`ButtonSecondary`** — fond `surface-raised`, texte `text-primary`, bordure `border`. Usage : actions secondaires (NO HONK, annuler).
- **`ButtonGhost`** — transparent, texte `text-secondary`. Usage : liens, actions tertiaires.
- **`ButtonAccentOutline`** — bordure `accent-border`, fond `accent-dim`, texte `accent`. Usage : actions contextuelles légères.
- **`ButtonHonk`** — CTA signature de l'app. Pleine largeur, fond `accent`, Syne 900 uppercase, `radius-md`. Padding généreux.

### Cartes
- **`HonkCard`** — carte de Honk reçu. Fond : gradient diagonal `accent-dim` → `surface`. Contient : avatar expéditeur + status dot, jeu + icône, timer (jaune si > 5min, orange si ≤ 5min), message optionnel, boutons HONK BACK / NO HONK.
- **`SessionCard`** — session en cours. Icône jeu, nom, `AvatarStack` des participants, indicateur "LIVE" (dot vert avec halo + label IBM Plex Mono).
- **`FriendRow`** — ligne ami : avatar + `StatusDot`, username, activité en cours, bouton `···` pour bottom sheet actions.
- **`GameCard`** — cover portrait ratio 3:4, nom en bas (gradient overlay), icône favori (Phosphor Star, filled = `accent`, outline = `text-secondary`), badge plateforme.
- **`FriendRequestCard`** — demande d'ami. Même fond gradient que `HonkCard`. Boutons accepter (accent) / refuser (surface-raised).

### Inputs
- **`TextInput`** — fond `surface`, bordure `border` au repos, bordure `accent` au focus. Label IBM Plex Mono uppercase au-dessus. Icône Phosphor Eye pour les champs mot de passe.
- **`SearchBar`** — icône Phosphor MagnifyingGlass à gauche, fond `surface`, clear button à droite.
- **`SegmentedTabs`** — fond `surface`, onglet actif : fond `surface-raised`, texte `text-primary`. Sert pour Reçus/Envoyés/Historique, Amis/Flocks.
- **`FilterChip`** — pill scrollable. Actif : fond `accent`, texte `text-on-accent`. Inactif : fond `surface`, bordure `border`, texte `text-secondary`.

### Feedback & états
- **`StatusDot`** — point coloré selon statut : `success` (ONLINE), `warning` (AWAY), `danger` (DND), `text-secondary` (OFFLINE). Bordure `background` pour l'isolation.
- **`Badge`** — chip IBM Plex Mono. Variantes : accent (Honks en attente), success (LIVE), warning (timer proche), neutral (statut texte).
- **`ProgressBar`** — barre de progression 3px, fond `surface`, remplissage `accent`. Utilisée dans le flow création Honk (1/3 → 2/3 → 3/3).
- **`Toggle`** — actif : fond `accent`, thumb `text-on-accent`. Inactif : fond `surface-raised`, bordure `border`, thumb `text-secondary`.
- **`Toast`** — in-app, fond `surface-raised`, bordure gauche `accent`, durée courte.
- **`EmptyState`** — icône Phosphor large (64px), titre Syne, sous-titre `text-secondary`, CTA optionnel.

### Modales & Sheets
- **`BottomSheet`** — `radius-lg` en haut, handle bar (`border`), fond `surface`. Utilisé pour : actions ami (···), confirmation destructive.
- **`AvatarStack`** — avatars ronds superposés (overlap -6px), bordure `surface` pour isolation. Affiche les participants d'une session.

---

## 3. Navigation

**Structure :** expo-router, navigation par tabs + stack par tab.

```
(tabs)/
  index          → Accueil (Dashboard)
  friends        → Amis
  games          → Jeux (Catalogue)
  honks          → Honks (liste reçus/envoyés)
  settings       → Paramètres

(stack — modal ou push selon contexte)/
  honk/create/1  → Créer Honk — Étape 1 : Jeu
  honk/create/2  → Créer Honk — Étape 2 : Destinataires
  honk/create/3  → Créer Honk — Étape 3 : Envoyer
  game/[id]      → Fiche jeu
  profile/[id]   → Profil utilisateur
  session/[id]   → Session en cours
```

**Bottom tab bar :** fond `surface`, bordure top `border`. Badge notification sur Honks (fond `accent`) et Amis.

---

## 4. Écrans

### 4.1 Login

**Structure :** Logo centré (icône H dans carré `accent`, titre HONKS Syne 800) + tagline.

**Ordre des éléments :**
1. Logo + titre + tagline
2. Input email
3. Input mot de passe (icône Eye reveal)
4. Lien "Mot de passe oublié ?" (aligné à droite, texte `accent`)
5. **Bouton SE CONNECTER** (`ButtonPrimary` pleine largeur)
6. Divider "ou continuer avec"
7. OAuth : boutons Google + Discord côte à côte (`ButtonSecondary`)
8. Lien "Pas encore de compte ? Inscription"

**Note UX :** Email/mdp en priorité, OAuth en alternative secondaire.

---

### 4.2 Inscription

**Structure :** Même logo que Login + titre "Créer un compte".

**Ordre des éléments :**
1. Logo + titre "Créer un compte" + tagline
2. Input username
3. Input email
4. Input mot de passe (icône Eye reveal)
5. Input confirmer le mot de passe (icône Eye reveal)
6. **Bouton CRÉER MON COMPTE** (`ButtonPrimary` pleine largeur)
7. Lien "Déjà un compte ? Connexion"

---

### 4.3 Dashboard (Accueil)

**Header :** Avatar (+ StatusDot), salutation "Bonsoir, [username]" Syne 800, cloche notifications avec badge.

**Sections (scroll vertical) :**
1. **CTA HONK** — bannière pleine largeur `accent`, texte "HONK !" Syne 900, sous-titre "Qui est dispo ce soir ?", icône Phosphor à droite. Élément signature de l'app.
2. **Honks reçus** — label + compteur "X en attente". `HonkCard` par Honk. Gradient teinté accent pour signaler l'urgence.
3. **Sessions actives** — label + "Voir tout" accent. `SessionCard` avec indicateur LIVE (dot + halo).
4. **Amis en ligne** — scroll horizontal d'avatars avec `StatusDot` et username.

---

### 4.4 Jeux (Catalogue)

**Header :** Titre "Jeux" Syne 800 + badge "X JEUX" (fond `accent-dim`, bordure `accent-border`, texte `accent`).

**Éléments :**
1. `SearchBar`
2. `FilterChip` scrollables horizontalement : TOUS / PC / PS5 / XBOX / SWITCH / MOBILE
3. **Section Favoris** — label IBM Plex Mono uppercase. Grille 3 colonnes de `GameCard` (ratio 3:4, cover IGDB, nom en overlay gradient, icône favori `accent` filled).
4. **Section Catalogue** — même grille. `GameCard` sans favoris = icône outline.

**Interaction favori :** tap sur l'icône bascule filled ↔ outline. Jeu favori = bordure `accent` sur la card.

**Source données :** API IGDB (covers, noms, plateformes).

> **Note terminologie :** `Flock` est l'entité unique couvrant à la fois les groupes privés (`isPrivate: true`) et les communautés publiques (`isPrivate: false`). Dans l'UI, un badge distingue les deux. L'ancien `Group` et `Community` du PRD initial sont fusionnés dans `Flock`.

---

### 4.5 Amis

**Header :** Titre "Amis" Syne 800 + bouton "AJOUTER" (`ButtonPrimary` compact).

**Éléments :**
1. `SearchBar`
2. **Section Demandes** — label + badge `accent` avec compteur. `FriendRequestCard` (gradient teinté) avec boutons accepter/refuser.
3. **Section En ligne** — label "EN LIGNE — X". `FriendRow` : avatar + `StatusDot`, username, activité, bouton `···`.
4. **Section Hors ligne** — label "HORS LIGNE — X". Mêmes `FriendRow` à opacity réduite (0.4).

**Bottom sheet (tap ···) :**
- En-tête : avatar + username + statut
- Actions : Voir le profil / Envoyer un message / — / Bloquer (danger)

**Note UX :** le bouton HONK n'apparaît pas dans la liste amis. Le flow Honk démarre toujours depuis le CTA Dashboard ou le tab Honks (jeu sélectionné en premier).

---

### 4.6 Honks

**Header :** Titre "Honks" Syne 800 + bouton "+ HONK" (`ButtonPrimary` compact).

**`SegmentedTabs` :** REÇUS / ENVOYÉS / HISTORIQUE

**Onglet Reçus :**
- Label "EN ATTENTE — X"
- `HonkCard` par Honk reçu. Timer en `accent` (> 5min) ou `warning` (≤ 5min).

**Onglet Envoyés :**
- Label "MES HONKS ACTIFS — X"
- Carte par Honk envoyé : jeu + nombre de destinataires + timer + résumé réponses (badges : X BACK / X NO / X EN ATTENTE).

**Onglet Historique :**
- Honks expirés, annulés, convertis en session. Lecture seule.

---

### 4.7 Flow création Honk (3 écrans)

Navigation en stack, barre de progression `accent` (3px) en haut de chaque écran. Bouton retour (`ButtonGhost` icône Phosphor ArrowLeft) en header.

#### Étape 1 — Choisir un jeu (1/3)
- `SearchBar`
- `FilterChip` : TOUS / PC / PS5 / XBOX / SWITCH
- **Section Favoris** — grille 3 colonnes `GameCard`, même présentation que catalogue. Jeu sélectionné : bordure `accent` 2px.
- **Section Catalogue** — même grille.
- Avancer automatiquement à l'étape 2 au tap sur un jeu.

#### Étape 2 — Choisir les destinataires (2/3)
- En-tête rappelant le jeu sélectionné.
- **Chips de sélection** en haut (scrollables) : chips taggées AMI / FLOCK avec bouton × pour désélectionner.
- `SegmentedTabs` : AMIS / FLOCKS (sélection mixable librement — un Flock privé = groupe d'amis, un Flock public = communauté).
- `SearchBar` par onglet.
- **Onglet AMIS** : `FriendRow` avec checkbox. Hors ligne = désactivé (opacity 0.4). Statut visible.
- **Onglet FLOCKS** : liste des Flocks de l'utilisateur. Badge `isPrivate` pour distinguer privé (groupe) de public (communauté). Nombre de membres affiché.
- Bouton "SUIVANT" en bas (`ButtonPrimary`), actif dès qu'au moins un destinataire est sélectionné.

#### Étape 3 — Envoyer (3/3)
- **Récap** (fond `surface`) : jeu sélectionné + destinataires organisés par type (Amis / Flocks) en chips `accent-dim`.
- Input message optionnel (placeholder "Ajouter un message...").
- **Sélecteur d'expiration** : 3 options en chips : 15 MIN (défaut, `accent`) / 30 MIN / 1H.
- **Bouton ENVOYER LE HONK** (`ButtonHonk` pleine largeur).

---

### 4.8 Paramètres

**Header :** Titre "Paramètres" Syne 800.

**Sections (scroll vertical) :**

1. **Profil card** — fond `surface`, avatar (bordure `accent` 2px) avec bouton edit (`accent`), username Syne 700, email `text-secondary`, chevron vers édition profil complète.

2. **Mon statut** — chips sélectionnables : EN LIGNE (success) / ABSENT (warning) / NE PAS DÉRANGER (danger) / HORS LIGNE (text-secondary). Chip actif = fond coloré + bordure. Le statut `IN_GAME` est positionné automatiquement par l'app — il n'est pas sélectionnable manuellement ici.

3. **Notifications** — toggles par type : Honks reçus / Sessions créées / Demandes d'amis / Invitations de session. `Toggle` accent.

4. **Compte** — liste : Modifier le profil / Changer le mot de passe / Comptes liés (badges Google, Discord).

5. **Application** — liste : Langue / Version.

6. **Danger zone** — bloc bordure `danger` atténuée : Se déconnecter / Supprimer le compte. Texte `danger`, icônes fond `danger` transparent.

---

## 5. États & interactions clés

| Situation | Traitement visuel |
|---|---|
| Honk reçu | `HonkCard` gradient teinté `accent-dim` |
| Timer Honk > 5 min | Badge timer fond `accent-dim`, texte `accent` |
| Timer Honk ≤ 5 min | Badge timer fond `warning` dim, texte `warning` |
| Session active | Dot vert avec halo + label "LIVE" IBM Plex Mono |
| Ami hors ligne | Row à opacity 0.4, désactivé dans sélection Honk |
| Jeu en favori | Icône Phosphor Star filled `accent`, bordure `accent` sur card |
| Jeu sélectionné (flow Honk) | Bordure `accent` 2px sur `GameCard` |
| Destinataire sélectionné | Chip `accent-dim` + bordure `accent-border` + tag AMI ou FLOCK + × |
| Toggle ON | Fond `accent`, thumb `text-on-accent` |
| Input focus | Bordure `accent` |
| Action destructive | Texte `danger`, séparée visuellement (divider ou bloc distinct) |

---

## 6. Règles d'implémentation

- Pas d'emojis dans l'UI. Icônes Phosphor exclusivement.
- IBM Plex Mono pour tous les éléments à caractère technique : labels uppercase, timers, compteurs, badges statuts, versions, identifiants.
- Le CTA HONK sur le dashboard est l'élément le plus saillant de l'app — ne jamais le minimiser.
- L'expiration d'un Honk (timer < 5 min) doit changer de couleur vers `warning` pour créer l'urgence.
- Les éléments désactivés (ami hors ligne, action non disponible) passent à opacity 0.4 — jamais cachés.
- Les actions destructives (bloquer, supprimer, se déconnecter) sont toujours séparées visuellement et colorées en `danger`.
