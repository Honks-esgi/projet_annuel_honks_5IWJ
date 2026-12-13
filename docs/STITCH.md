# STITCH.md — Honks Mobile UI

Prompts Google Stitch pour générer tous les écrans de l'application mobile Honks.  
Stitch accepte jusqu'à 5 écrans liés par génération — les écrans sont organisés en groupes cohérents.

---

## Contexte global — à inclure dans chaque prompt

> Coller ce bloc en tête de chaque prompt Stitch avant la description des écrans.

```
Application mobile "Honks" — une app sociale pour gamers qui permet d'envoyer une demande de disponibilité instantanée (appelée un "Honk") à ses amis pour jouer ensemble.

Style visuel :
- Fond principal : #12131A (noir nuit très profond)
- Surface cartes / inputs : #1C1D2B (noir bleuté)
- Surface surélevée : #25273A
- Couleur accent principale : #FFE600 (jaune signal pur — couleur signature de l'app, utilisée pour tous les CTA, éléments actifs, alerts)
- Texte principal : #FFFFFF
- Texte secondaire : #5A5C72 (gris bleuté)
- Texte sur fond jaune : #12131A
- Succès / statut ONLINE : #4ADE80 (vert)
- Warning / statut AWAY : #FB923C (orange)
- Danger / statut DND : #F87171 (rouge)
- Bordures : #2E3048

Typographie :
- Titres et CTA : Syne Bold (800) — énergie editorial, caractère fort
- Corps de texte : Syne Regular/Medium (400/500)
- Labels techniques, badges, statuts, timers : IBM Plex Mono (monospace)

Iconographie : Phosphor Icons, style outlined, stroke 1.5px. Aucun emoji.

Règles design :
- Dark mode exclusif
- Border radius : 6px (badges), 10px (cartes/inputs), 16px (modales/sheets), 9999px (avatars/pills)
- Espacement base 4px : 4, 8, 12, 16, 24, 32, 48
- Les éléments désactivés passent à opacity 0.4, jamais cachés
- Les actions destructives sont toujours en rouge #F87171, séparées visuellement
- Bottom tab bar fixe en bas : Accueil, Amis, Jeux, Honks, Paramètres
```

---

## Groupe 1 — Authentification (2 écrans)

### Prompt Stitch

```
[CONTEXTE GLOBAL CI-DESSUS]

Génère 2 écrans mobile pour l'authentification de l'app Honks.

---

ÉCRAN 1 — Login

Logo centré en haut : carré jaune #FFE600 avec la lettre "H" en noir, border-radius 14px, 56x56px. En dessous, titre "HONKS" en Syne 800, blanc. Tagline "Qui est dispo ce soir ?" en gris secondaire.

Layout vertical scrollable, fond #12131A :
1. Zone logo + titre + tagline centrés
2. Label "EMAIL" en IBM Plex Mono uppercase gris, puis input email (fond #1C1D2B, bordure #2E3048, border-radius 10px, padding 12px)
3. Label "MOT DE PASSE" en IBM Plex Mono uppercase gris, puis input password avec icône Eye Phosphor à droite pour révéler (fond #1C1D2B, bordure #2E3048)
4. Lien "Mot de passe oublié ?" aligné à droite, texte #FFE600
5. Bouton pleine largeur "SE CONNECTER" — fond #FFE600, texte noir #12131A, Syne 800, border-radius 10px, padding 14px
6. Séparateur horizontal avec texte centré "ou continuer avec" en gris
7. Deux boutons côte à côte : "Google" et "Discord" — fond #1C1D2B, bordure #2E3048, icône + label blanc, border-radius 10px
8. Lien centré en bas : "Pas encore de compte ? Inscription" — "Inscription" en jaune #FFE600

---

ÉCRAN 2 — Inscription

Même logo en haut que le login (carré jaune H + titre HONKS + tagline "Rejoins tes amis sur Honks.").

Layout vertical scrollable, fond #12131A :
1. Zone logo + titre "Créer un compte" (Syne 800 blanc) + tagline gris
2. Label "USERNAME" IBM Plex Mono + input (fond #1C1D2B, bordure active #FFE600 car champ focus)
3. Label "EMAIL" + input (bordure #2E3048)
4. Label "MOT DE PASSE" + input avec icône Eye Phosphor droite (bordure #2E3048)
5. Label "CONFIRMER LE MOT DE PASSE" + input avec icône Eye Phosphor droite (bordure #2E3048)
6. Bouton pleine largeur "CRÉER MON COMPTE" fond #FFE600 texte noir Syne 800
7. Lien centré "Déjà un compte ? Connexion" — "Connexion" en jaune
```

---

## Groupe 2 — Dashboard + Jeux (2 écrans)

### Prompt Stitch

```
[CONTEXTE GLOBAL CI-DESSUS]

Génère 2 écrans mobile pour l'app Honks.

---

ÉCRAN 1 — Dashboard (Accueil)

Bottom tab bar fixe en bas : 5 onglets (Accueil actif en jaune #FFE600, Amis, Jeux, Honks avec badge numérique "2" fond jaune, Paramètres — inactifs en gris). Fond tab bar #1C1D2B, bordure top #2E3048.

Header en haut : à gauche, avatar rond 44px (fond #25273A, bordure #2E3048) avec un dot de statut vert #4ADE80 en bas à droite (10px, bordure #12131A). À côté : label "Bonsoir," en IBM Plex Mono gris uppercase, et en dessous "Thomas" en Syne 800 blanc 17px. À droite : bouton carré #1C1D2B (38px, border-radius 10px) avec icône Bell Phosphor gris, badge rond jaune #FFE600 en haut à droite avec "2" en noir.

Scroll vertical, sections de haut en bas :

1. BANNIÈRE CTA HONK — carte pleine largeur fond jaune #FFE600, border-radius 14px, padding 18px. À gauche : titre "HONK !" Syne 900 noir 18px, sous-titre "Qui est dispo ce soir ?" noir opacity 0.7 11px. À droite : carré noir #12131A 40px border-radius 10px avec icône Megaphone Phosphor jaune.

2. SECTION "Honks reçus" — label Syne 700 blanc 13px + compteur "2 en attente" gris IBM Plex Mono à droite. En dessous : une HonkCard — fond gradient diagonal de #FFE60012 (coin haut-gauche) vers #1C1D2B (coin bas-droit), border-radius 12px, padding 14px. Contenu : avatar rond 32px + dot vert, nom "Lucas" Syne 600 blanc, "Valorant · il y a 2 min" IBM Plex Mono gris 10px. Timer badge "12 min" fond #FFE60015 bordure #FFE60040 texte jaune IBM Plex Mono. En bas de la carte : deux boutons côte à côte — "HONK BACK" fond jaune texte noir Syne 800, "NO HONK" fond #25273A texte gris.

3. SECTION "Sessions actives" — label + lien "Voir tout" jaune. SessionCard : fond #1C1D2B border-radius 12px, icône jeu 40px carré, nom "Valorant" blanc, avatars superposés (overlap) de 3 participants avec couleurs différentes, à droite : dot vert 7px avec halo vert semi-transparent + label "LIVE" IBM Plex Mono vert #4ADE80.

4. SECTION "Amis en ligne" — label. Scroll horizontal d'avatars (44px ronds) avec dots de statut colorés et username en dessous (10px blanc).

---

ÉCRAN 2 — Jeux (Catalogue)

Bottom tab bar fixe : onglet "Jeux" actif en jaune, les autres inactifs gris.

Header : titre "Jeux" Syne 800 blanc 20px. À droite : badge "142 JEUX" fond #FFE60015 bordure #FFE60040 texte jaune IBM Plex Mono 9px.

Scroll vertical :
1. SearchBar pleine largeur — icône MagnifyingGlass Phosphor gris à gauche, fond #1C1D2B, bordure #2E3048, border-radius 10px, placeholder "Rechercher un jeu..." gris.
2. Chips filtre plateforme scrollables horizontalement (pills) : "TOUS" actif fond jaune texte noir, "PC" "PS5" "XBOX" "SWITCH" inactifs fond #1C1D2B bordure #2E3048 texte gris IBM Plex Mono.
3. Label section "MES FAVORIS" IBM Plex Mono uppercase gris. Grille 3 colonnes de GameCards : chaque card = rectangle portrait ratio 3:4, fond #25273A, border-radius 8px, bordure #2E3048 (favori = bordure #FFE600 2px). Overlay gradient du bas (transparent → #0E0E10). Nom du jeu en blanc 8px Syne en bas à gauche. Icône favori Star Phosphor en haut à droite : filled jaune si favori, outline gris si non-favori. Jeux : "Valorant" (favori, bordure jaune), "CS2" (favori), "LoL" (favori).
4. Label section "CATALOGUE" + même grille de GameCards sans bordure accent : "Fortnite", "Minecraft", "Apex", "R6", "Overwatch 2", "GTA V".
```

---

## Groupe 3 — Amis (2 vues : liste + bottom sheet)

### Prompt Stitch

```
[CONTEXTE GLOBAL CI-DESSUS]

Génère 2 écrans mobile pour l'app Honks — la liste des amis et la bottom sheet d'actions.

---

ÉCRAN 1 — Amis (liste)

Bottom tab bar fixe : onglet "Amis" actif jaune.

Header : titre "Amis" Syne 800 blanc 20px. À droite : bouton compact "AJOUTER" fond #FFE600 texte noir #12131A IBM Plex Mono 800, icône Plus Phosphor à gauche, border-radius 8px.

Scroll vertical :
1. SearchBar pleine largeur fond #1C1D2B bordure #2E3048 placeholder "Rechercher un ami...".
2. Section "DEMANDES" — label IBM Plex Mono uppercase gris + badge rond jaune "2". En dessous : FriendRequestCard (fond gradient #FFE60010 → #1C1D2B, border-radius 12px, padding 12px) avec avatar rond 38px, nom "alex_plays" Syne 600 blanc, "1 ami en commun" IBM Plex Mono gris. À droite : deux boutons carrés 32px — accepter fond #FFE600 icône Check Phosphor noir, refuser fond #25273A icône X Phosphor gris.
3. Section "EN LIGNE — 3" — label gris IBM Plex Mono uppercase. Trois FriendRows séparées par bordures #2E3048 : chaque row = avatar rond 40px (bordure #2E3048) + dot statut bas-droit, nom Syne 600 blanc 13px, activité IBM Plex Mono gris 10px, bouton "···" carré 32px fond #1C1D2B bordure #2E3048 border-radius 8px à droite (3 dots gris). Rows : "Lucas" dot vert + "Sur Valorant", "Sara" dot vert + "En ligne", "Nico" dot orange opacity 0.6 + "Absent" texte orange.
4. Section "HORS LIGNE — 8" — row "Max" à opacity 0.4, dot gris, "Il y a 3h", bouton ··· aussi atténué. Puis "+ 7 autres" centré en gris.

---

ÉCRAN 2 — Bottom sheet actions ami (overlay sur la liste)

Fond : l'écran liste en arrière-plan à opacity 0.3.
Bottom sheet qui remonte depuis le bas : fond #1C1D2B, border-radius 20px 20px 0 0, bordure top #2E3048. Handle bar 36px × 4px fond #2E3048 centré en haut.

Contenu de la sheet :
1. En-tête avec avatar rond 46px + dot vert + nom "Lucas" Syne 700 blanc 15px + "Sur Valorant" IBM Plex Mono gris. Séparé par une bordure #2E3048.
2. Liste d'actions verticales, padding 13px 12px, border-radius 10px :
   - "Voir le profil" : icône User Phosphor gris 18px + label blanc Syne 500 14px. Fond #25273A.
   - "Envoyer un message" : icône ChatCircle Phosphor gris + label blanc. Fond transparent.
   - Séparateur #2E3048.
   - "Bloquer" : icône ProhibitInset Phosphor fond #F8717130 + label rouge #F87171 Syne 500.
```

---

## Groupe 4 — Honks tab + Flow création (5 écrans)

### Prompt Stitch

```
[CONTEXTE GLOBAL CI-DESSUS]

Génère 5 écrans mobile pour l'app Honks : le tab Honks et le flow de création en 3 étapes.

---

ÉCRAN 1 — Tab Honks

Bottom tab bar fixe : onglet "Honks" actif jaune avec badge blanc "2".

Header : titre "Honks" Syne 800 blanc 20px. À droite : bouton "+ HONK" compact fond #FFE600 texte noir IBM Plex Mono 900.

Segmented tabs sous le header (fond #1C1D2B, border-radius 10px, padding 3px) : "REÇUS" actif fond #FFE600 texte noir IBM Plex Mono 800, "ENVOYÉS" et "HISTORIQUE" inactifs texte gris.

Label "EN ATTENTE — 2" IBM Plex Mono uppercase gris.

Deux HonkCards (gradient #FFE60012 → #1C1D2B, border-radius 12px, padding 14px) :
Card 1 : avatar + dot vert, "Lucas" blanc, icône jeu + "Valorant" IBM Plex Mono gris. Timer badge fond #FFE60015 bordure #FFE60040 texte jaune IBM Plex Mono "11:24". Message italique blanc 12px "Rank ce soir, on y va ?". Boutons : "HONK BACK" jaune noir Syne 900 / "NO HONK" #25273A gris.
Card 2 : "Sara" + "Rocket League". Timer badge fond orange dim texte #FB923C "3:12" (urgent). Mêmes boutons.

Label "MES HONKS ACTIFS — 1". Carte envoyé : fond #1C1D2B, icône jeu + "CS2 · 5 destinataires" blanc, timer "8:40" gris. Badges réponses sur une ligne : "2 BACK" fond vert dim texte vert, "1 NO" fond #25273A gris, "2 EN ATTENTE" fond #25273A gris.

---

ÉCRAN 2 — Créer un Honk, Étape 1/3 : Choisir un jeu

Pas de bottom tab bar. Header : bouton retour ArrowLeft Phosphor carré #1C1D2B à gauche, titre "Choisir un jeu" Syne 800 blanc, indicateur "1 / 3" IBM Plex Mono gris à droite. Barre de progression 3px sous le header : fond #1C1D2B, remplissage jaune 33% de la largeur.

Contenu scrollable :
1. SearchBar fond #1C1D2B bordure #2E3048 placeholder "Rechercher...".
2. Chips filtre plateforme scrollables : "TOUS" actif jaune, "PC" "PS5" "XBOX" "SWITCH" inactifs gris.
3. Label "MES FAVORIS" IBM Plex Mono gris. Grille 3 colonnes GameCards ratio 3:4, fond #25273A, overlay gradient bas. "Valorant" avec bordure #FFE600 2px (sélectionné), "CS2" et "LoL" (favoris non-sélectionnés, bordure normale, icône Star filled jaune). Nom en bas de chaque card.
4. Label "CATALOGUE". Même grille : "Fortnite", "Apex", "R6" — sans bordure accent, icône Star outline gris.

---

ÉCRAN 3 — Créer un Honk, Étape 2/3 : Destinataires

Header : bouton retour + titre "Destinataires" Syne 800 + sous-titre "Valorant" IBM Plex Mono gris avec icône jeu + indicateur "2 / 3". Barre de progression jaune 66%.

Zone de sélection en cours (chips scrollables, flex-wrap) : chips fond #FFE60015 bordure #FFE60050 texte jaune, chacune taggée avec type IBM Plex Mono très petit gris : "Lucas AMI ×", "Squad FPS GROUPE ×", "Val Paris FLOCK ×".

Segmented tabs : "AMIS" actif fond #25273A texte blanc, "GROUPES" et "FLOCKS" inactifs gris.

SearchBar.

Liste amis :
- "Lucas" (sélectionné) : fond #1C1D2B, dot orange (IN_GAME Valorant), avatar 30px, nom blanc 11px, "Sur Valorant" mono gris, checkbox rond plein jaune #FFE600 avec ✓ noir à droite.
- "Sara" : fond transparent, dot vert, checkbox rond outline #2E3048.
- "Max" : opacity 0.4, dot gris "Hors ligne", checkbox outline très atténué.

Bouton pleine largeur "SUIVANT" fond #FFE600 texte noir Syne 900 fixé en bas au-dessus du clavier.

---

ÉCRAN 4 — Créer un Honk, Étape 3/3 : Envoyer

Header : bouton retour + titre "Envoyer" Syne 800 + "3 / 3". Barre de progression jaune 100%.

Contenu scrollable :
1. Carte récap fond #1C1D2B border-radius 12px padding 12px : label "RÉCAP" IBM Plex Mono gris uppercase. Ligne jeu : icône 14px + "Valorant" Syne 600 blanc. Sous-label "AMIS" IBM Plex Mono gris + chip "Lucas" #FFE60015 bordure #FFE60040 texte jaune. Sous-label "GROUPES" + chip "Squad FPS". Sous-label "FLOCKS" + chip "Val Paris".
2. Input message optionnel fond #1C1D2B bordure #2E3048 placeholder "Message (optionnel)..." gris.
3. Label "EXPIRATION" IBM Plex Mono gris. 3 chips égales : "15 MIN" actif fond #FFE600 texte noir Syne 800 / "30 MIN" / "1H" inactifs fond #1C1D2B bordure #2E3048 gris.
4. Bouton pleine largeur "ENVOYER LE HONK" fond #FFE600 texte noir #12131A Syne 900 14px, border-radius 12px, padding 15px.

---

ÉCRAN 5 — Confirmation Honk envoyé (état succès)

Pas de bottom tab bar. Fond #12131A centré verticalement.

Icône CheckCircle Phosphor 64px filled jaune #FFE600.
Titre "Honk envoyé !" Syne 800 blanc 24px centré.
Sous-titre "3 personnes ont été notifiées." IBM Plex Mono gris centré.

Carte récap centrée fond #1C1D2B border-radius 12px : icône jeu + "Valorant" + chips destinataires + timer "Expire dans 15 min" IBM Plex Mono gris.

Bouton "RETOUR À L'ACCUEIL" fond #FFE600 texte noir Syne 800 pleine largeur.
Lien ghost "Voir mes Honks envoyés" texte gris centré.
```

---

## Groupe 5 — Paramètres (1 écran)

### Prompt Stitch

```
[CONTEXTE GLOBAL CI-DESSUS]

Génère 1 écran mobile pour les paramètres de l'app Honks.

---

ÉCRAN — Paramètres

Bottom tab bar fixe : onglet "Paramètres" actif jaune, autres inactifs gris.

Header : titre "Paramètres" Syne 800 blanc 20px.

Scroll vertical, sections de haut en bas :

1. PROFIL CARD — fond #1C1D2B border-radius 14px padding 14px flex horizontal. Avatar rond 52px, bordure #FFE600 2px, + bouton edit rond 18px fond #FFE600 bordure #1C1D2B en bas-droit (icône PencilSimple Phosphor noir). Texte : "thomas_gg" Syne 700 blanc 15px, "thomas@example.com" IBM Plex Mono gris 11px. Icône CaretRight Phosphor gris 10px à droite.

2. Section "MON STATUT" — label IBM Plex Mono gris uppercase. Chips flex-wrap : "EN LIGNE" actif fond #4ADE8020 bordure #4ADE80 texte #4ADE80 + dot vert, "ABSENT" inactif fond #1C1D2B bordure #2E3048 + dot orange texte gris, "NE PAS DÉRANGER" + dot rouge, "HORS LIGNE" + dot gris. Pills border-radius 9999px.

3. Section "NOTIFICATIONS" — label IBM Plex Mono gris uppercase. Card fond #1C1D2B border-radius 12px overflow hidden. 4 rows séparées par bordure #2E3048 (padding 13px 14px chacune) : icône Phosphor gris + label blanc Syne 500 13px + Toggle à droite. Toggles : "Honks reçus" ON (fond #FFE600, thumb #12131A à droite), "Sessions créées" ON, "Demandes d'amis" ON, "Invitations de session" OFF (fond #25273A bordure #2E3048, thumb #5A5C72 à gauche).

4. Section "COMPTE" — label + card #1C1D2B border-radius 12px. Rows : "Modifier le profil" + icône CaretRight, "Changer le mot de passe" + CaretRight, "Comptes liés" + badge "GOOGLE" fond #4ADE8020 texte vert IBM Plex Mono border-radius 4px.

5. Section "APPLICATION" — card #1C1D2B. Rows : "Langue" + valeur "Français" IBM Plex Mono gris, "Version" + "1.0.0" IBM Plex Mono gris.

6. DANGER ZONE — card fond #1C1D2B border-radius 12px bordure #F8717130. Rows : "Se déconnecter" texte #F87171 + icône SignOut Phosphor fond #F8717130, séparateur, "Supprimer le compte" texte #F87171 + icône Trash Phosphor fond #F8717130.
```

---

## Notes d'utilisation

- **Coller le contexte global** en tête de chaque prompt — Stitch ne conserve pas la mémoire entre sessions.
- **Itérer par groupe** : générer les 5 écrans du groupe 4 ensemble pour que Stitch maintienne la cohérence du flow.
- **Export** : utiliser l'export Figma pour récupérer les tokens et pouvoir ajuster les détails.
- **Référence** : ce fichier suit fidèlement `docs/superpowers/specs/2026-06-02-honks-design-mobile.md` — en cas de divergence, le DESIGN file fait foi.
