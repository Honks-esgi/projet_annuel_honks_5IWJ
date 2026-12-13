# Honks — Plan de Sprints (Agile, Juin → Décembre 2026)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Livrer l'application Honks de zéro à production en 10 sprints de 2 semaines (S0 → S9), en livrant la valeur métier maximale dès les premiers sprints, avec toutes les exigences du projet annuel ESGI couvertes avant la deadline de début décembre.

**Architecture:** Monorepo — `apps/api` (NestJS, architecture maintainable, PostgreSQL), `apps/mobile` (Expo 54, expo-router). VPS Docker, preprod + prod séparées, observabilité complète, backup 3-2-1.

**Tech Stack:** NestJS · PostgreSQL · TypeORM · React Native · Expo 54 · expo-router · Socket.io · IGDB API · Expo Push Notifications · OAuth2 (Google, Discord) · TOTP (2FA) · Umami · Sentry/GlitchTip · Uptime Kuma · Docker · Ansible · GitHub Actions

**Calendrier :** Début juin → Début décembre = ~26 semaines. 10 sprints × 2 semaines = 20 semaines actives + 6 semaines de buffer pour imprévus et présentation finale.

---

## Équipe

| Alias | Rôle |
|---|---|
| **P1** | Backend Lead — domaine métier, API, sécurité |
| **P2** | Mobile Lead — React Native, Expo, UI/UX |
| **P3** | Full-stack + DevOps — backend support, infra, outils, observabilité |

**Conventions :**
- Branches : `feature/<sujet>`, `fix/<sujet>`, `infra/<sujet>`
- Commits conventionnels : `feat:` `fix:` `chore:` `infra:` `test:` `docs:`
- PR obligatoire avant merge sur `develop` — review croisée minimale (1 approbation)
- Suivi de projet : **GitHub Projects** (board Kanban, colonnes Backlog / In Progress / Review / Done)
- Séances de suivi ESGI : avoir une démo fonctionnelle à chaque séance

---

## Principe Agile appliqué

```
S0  → Fondations (infra + design) — pas de features
S1  → Auth complet — on peut se connecter
S2  → Honk MVP — on peut envoyer et recevoir un Honk ← DEMO #1
S3  → Session auto + temps réel — une partie se lance
S4  → Games + Social — le catalogue et les amis
S5  → Sécurité + Observabilité — production-ready
S6  → Tests + IaC + Backup — qualité et résilience
S7  → Préprod + QA — démo end-to-end stable ← DEMO #2
S8  → RGPD + Legal + Polish
S9  → Production + Store ← LIVRAISON FINALE
```

---

## Sprint 0 — Fondations (semaines 1–2)

> Zéro friction au démarrage. Tout le monde peut coder dès S1. Figma livré pour que P2 ait ses maquettes.

### P1 — Architecture API

- [ ] `nest new api --strict` dans `apps/api/`
- [ ] Structurer le projet :
  ```
  apps/api/src/
    domain/           ← entités pures, interfaces de repository, value objects
    application/      ← use cases, DTOs
    infrastructure/   ← modules NestJS, controllers, TypeORM repositories, guards
    shared/           ← exceptions, types, helpers
  ```
- [ ] Configurer TypeORM + PostgreSQL (migrations activées, `synchronize: false`)
- [ ] Créer `docker-compose.dev.yml` :
  ```yaml
  services:
    postgres:
      image: postgres:16-alpine
      environment: { POSTGRES_DB: honks, POSTGRES_USER: honks, POSTGRES_PASSWORD: "${DB_PASSWORD}" }
      ports: ["5432:5432"]
      volumes: ["pgdata:/var/lib/postgresql/data"]
    api:
      build: { context: ./apps/api, dockerfile: Dockerfile.dev }
      depends_on: [postgres]
      env_file: .env
      ports: ["3000:3000"]
      volumes: ["./apps/api:/app"]
  volumes: { pgdata: {} }
  ```
- [ ] Créer `.env.example` complet (DB, JWT_SECRET, REFRESH_SECRET, IGDB keys, OAuth keys, FCM, SENTRY_DSN)
- [ ] Commit : `chore: NestJS API bootstrap + Docker dev stack`

### P2 — Figma Design System

- [ ] Créer fichier Figma "Honks — Design System"
- [ ] Implémenter tous les tokens couleur + typographie du `DESIGN.md`
- [ ] Créer composants Figma : tous les boutons, inputs, cartes, BottomTabBar, StatusDot, Badge, Toggle, AvatarStack, BottomSheet
- [ ] Lancer STITCH sur les 5 groupes d'écrans (`docs/STITCH.md`), importer dans Figma
- [ ] Finaliser tous les écrans haute fidélité (Login, Register, Dashboard, Jeux, Amis, Honks, Flow création ×3, Paramètres)
- [ ] Exporter assets vers `apps/mobile/assets/` (icon, splash, app icon adaptatif Android)

### P3 — Infrastructure & Outils

- [ ] Provisionner VPS (Ubuntu 24.04, min 4 Go RAM / 2 vCPU)
- [ ] Installer Docker + Docker Compose, configurer UFW (firewall) : ouvrir 80/443/22, fermer tout le reste
- [ ] Déployer **Docker Registry v2** auto-hébergé (port 5000, protégé par auth basique + TLS via Nginx)
- [ ] Configurer DNS : `api.honks.app`, `honks.app`, `preprod.api.honks.app`, `registry.honks.app`
- [ ] Installer Nginx + Certbot (SSL Let's Encrypt) sur tous les sous-domaines
- [ ] Créer apps OAuth : Google Cloud Console + Discord Developer Portal, noter les keys dans `.env.example`
- [ ] Créer compte IGDB (Twitch Developer) → `CLIENT_ID` + `CLIENT_SECRET`
- [ ] Configurer GitHub Projects : board Kanban, colonnes Backlog / In Progress / Review / Done
- [ ] Créer workflow CI GitHub Actions (lint + typecheck + build sur chaque PR) :
  ```yaml
  name: CI
  on: [pull_request]
  jobs:
    api:
      runs-on: ubuntu-latest
      steps:
        - uses: actions/checkout@v4
        - uses: actions/setup-node@v4
          with: { node-version: 20 }
        - run: npm ci && npm run lint && npm run build
          working-directory: apps/api
    mobile:
      runs-on: ubuntu-latest
      steps:
        - uses: actions/checkout@v4
        - uses: actions/setup-node@v4
          with: { node-version: 20 }
        - run: npm ci && npm run lint
          working-directory: apps/mobile
  ```
- [ ] Commit : `infra: VPS setup, Docker registry, Nginx SSL, firewall, CI pipeline`

---

## Sprint 1 — Authentification complète (semaines 3–4)

> À la fin de ce sprint : un utilisateur peut s'inscrire, se connecter (email + OAuth), activer le 2FA, et recevoir un magic link. Toutes les exigences sécurité du projet.md liées à l'auth sont couvertes.

### P1 — Domaine User + Auth email

- [ ] Entité domaine `User` (tous les champs du PRD : id, username, firstName, lastName, birthDate, email, avatarUrl, status, isActive, role, lastLoginAt, createdAt, updatedAt)
- [ ] Entités TypeORM : `UserEntity`, `UserAuthEntity` (passwordHash, verificationToken, resetPasswordToken, emailVerifiedAt, passwordChangedAt, failedLoginAttempts, lockedUntil), `UserOAuthEntity`, `UserDeviceEntity`
- [ ] Use cases :
  - `RegisterWithEmailUseCase` — argon2 hash, validation mdp fort (12 car., chiffres, lettres, symboles), création User + UserAuth
  - `LoginWithEmailUseCase` — vérifier hash, incrémenter `failedLoginAttempts`, locker compte après 5 échecs (`lockedUntil = now + 15min`), retourner JWT + refresh
  - `RefreshTokenUseCase`
  - `ForgotPasswordUseCase` — générer token + envoyer email (Nodemailer ou Resend)
  - `ResetPasswordUseCase` — valider token, nouveau hash
  - `VerifyEmailUseCase`
  - `CheckPasswordExpiryUseCase` — vérifier si `passwordChangedAt` > 60 jours → forcer reset
- [ ] Guard JWT + stratégie Passport local
- [ ] Tests unitaires : `RegisterUseCase` (mdp faible → erreur, mdp fort → succès), `LoginUseCase` (5 échecs → locked)
- [ ] Commit : `feat: user domain + email auth with brute force protection + password expiry`

### P2 — Mobile : Setup Expo Router + Auth screens

- [ ] Initialiser structure expo-router :
  ```
  app/
    (auth)/
      login.tsx
      register.tsx
    (tabs)/
      index.tsx
      friends.tsx
      games.tsx
      honks.tsx
      settings.tsx
    _layout.tsx
  ```
- [ ] Configurer polices Syne + IBM Plex Mono via `expo-font`
- [ ] Créer `src/theme/tokens.ts` (couleurs, radii, spacings du DESIGN.md)
- [ ] Implémenter composants de base : `ButtonPrimary`, `ButtonSecondary`, `ButtonGhost`, `TextInput` (avec Eye reveal)
- [ ] Écran Login (DESIGN §4.1) : email/mdp, OAuth, lien register — validation zod
- [ ] Écran Register (DESIGN §4.2) : username, email, mdp + confirm, validation force mdp (feedback visuel)
- [ ] Persistance JWT via `expo-secure-store`, refresh automatique sur 401
- [ ] Commit : `feat: Expo Router setup + login/register screens + design tokens`

### P3 — OAuth + Magic Link + 2FA

- [ ] OAuth Google + Discord : stratégies Passport, endpoints `/auth/google`, `/auth/discord`, callback + redirect deep link mobile
- [ ] Magic Link : générer token signé (JWT 15min), envoyer email avec lien `honks://auth/magic?token=xxx`, endpoint `/auth/magic/verify`
- [ ] 2FA TOTP : `speakeasy` + `qrcode` — use cases `Enable2FAUseCase` (génère secret + QR), `Verify2FAUseCase` (valide code TOTP), `Disable2FAUseCase`
- [ ] Endpoint `POST /users/me/devices` — enregistrement FCM token push
- [ ] Tests unitaires : `Enable2FAUseCase` (QR généré), `Verify2FAUseCase` (code valide vs invalide)
- [ ] Commit : `feat: OAuth Google/Discord + magic link + TOTP 2FA`

---

## Sprint 2 — Honk MVP (semaines 5–6) 🎯 DEMO #1

> C'est le sprint le plus important. À la fin : Thomas peut honker Lucas, Lucas reçoit une notification, répond, et une session est créée. Toute la valeur produit est démontrée.

### P1 — HonkModule + SessionModule (noyau)

- [ ] Entités TypeORM : `HonkEntity`, `HonkRecipientEntity`, `SessionEntity`, `SessionParticipantEntity`
- [ ] Use cases :
  - `CreateHonkUseCase` — créer Honk, résoudre destinataires (amis directs + membres des flocks ciblés → liste `HonkRecipient` dédupliquée), déclencher notifications
  - `RespondToHonkUseCase` — HONK_BACK : créer/rejoindre session ; NO_HONK : statut refus
  - `ExpireHonksUseCase` — cron `@nestjs/schedule` toutes les minutes, honks expirés → statut `EXPIRED`
  - `CreateSessionUseCase` — appelé par `RespondToHonkUseCase` à la 1ère réponse positive
  - `GetReceivedHonksUseCase`, `GetSentHonksUseCase`
- [ ] Endpoints : `POST /honks`, `PATCH /honks/:id/respond`, `GET /honks/received`, `GET /honks/sent`
- [ ] Tests : `CreateHonkUseCase` (happy path + expiration), `RespondToHonkUseCase` (1ère réponse → session créée, 2ème réponse → rejoint session existante)
- [ ] Commit : `feat: honk creation + response + auto session creation`

### P2 — Mobile : Dashboard + HonkCard + Tab Honks

- [ ] Composant `HonkCard` (gradient `accent-dim`, timer countdown avec changement couleur < 5min, HONK BACK / NO HONK)
- [ ] Composant `SessionCard` (dot LIVE avec halo vert)
- [ ] Composant `AvatarStack`, `StatusDot`, `Badge`
- [ ] Composant `BottomTabBar` avec badges
- [ ] Écran Dashboard (DESIGN §4.3) : header user, bannière CTA HONK, section Honks reçus, section Sessions actives, Amis en ligne scroll horizontal
- [ ] Écran Honks (DESIGN §4.6) : SegmentedTabs REÇUS / ENVOYÉS / HISTORIQUE, HonkCards avec timer temps réel
- [ ] Commit : `feat: dashboard + honk tab + core card components`

### P3 — Push Notifications + FriendshipModule (minimal)

- [ ] `NotificationModule` : entité `NotificationEntity`, `CreateNotificationUseCase`, `PushNotificationService` (Expo Server SDK → FCM token)
- [ ] Brancher push sur : `HONK_RECEIVED`, `HONK_ACCEPTED`, `HONK_REFUSED`, `SESSION_CREATED`
- [ ] `FriendshipModule` minimal : `SendFriendRequestUseCase`, `AcceptFriendRequestUseCase`, `RefuseFriendRequestUseCase`, `GetFriendsUseCase`, `GetPendingRequestsUseCase`
- [ ] Côté mobile : configurer `expo-notifications`, demander permissions, enregistrer FCM token au login
- [ ] Tests : `PushNotificationService` (mock SDK), `SendFriendRequestUseCase`
- [ ] Commit : `feat: push notifications + friendship module`

---

## Sprint 3 — Sessions + Temps réel (semaines 7–8)

> Réponses et statuts en temps réel. La session s'affiche live sans refresh.

### P1 — SessionModule complet

- [ ] Entités : `SessionInvitationEntity`
- [ ] Use cases :
  - `InviteToSessionUseCase` — créer `SessionInvitation`, push `SESSION_INVITATION`
  - `RespondToSessionInvitationUseCase`
  - `LeaveSessionUseCase` (set `leftAt`)
  - `GetActiveSessionsUseCase`
- [ ] Endpoints : `GET /sessions/active`, `POST /sessions/:id/invite`, `PATCH /sessions/invitations/:id`, `DELETE /sessions/:id/leave`
- [ ] Tests : `InviteToSessionUseCase`, `LeaveSessionUseCase`
- [ ] Commit : `feat: session invitations + leave + active sessions`

### P2 — Mobile : Flow création Honk (3 écrans)

- [ ] `app/honk/create/step1.tsx` — Jeu : SearchBar debounce, FilterChips, Section Favoris (grille covers 3:4), Section Catalogue, barre progression 1/3, auto-navigation tap
- [ ] `app/honk/create/step2.tsx` — Destinataires : chips sélection mixtes AMI/FLOCK + ×, SegmentedTabs AMIS/FLOCKS, FriendRow + checkbox, Flocks avec badge privé/public, barre 2/3, bouton SUIVANT
- [ ] `app/honk/create/step3.tsx` — Envoyer : récap jeu + destinataires groupés, message optionnel, sélecteur expiration 15min/30min/1h, CTA ENVOYER LE HONK, écran succès, barre 3/3
- [ ] Commit : `feat: honk creation flow (3 steps)`

### P3 — WebSocket Gateway

- [ ] `RealtimeModule` avec `@nestjs/websockets` + Socket.io
- [ ] Auth WebSocket : vérification JWT dans `handleConnection`, rooms par `userId`
- [ ] Events émis par le serveur : `honk:received`, `honk:response`, `session:created`, `user:status`
- [ ] Côté mobile : `socket.io-client`, `useRealtimeStore` (Zustand), mise à jour des HonkCards + StatusDots en temps réel
- [ ] Endpoint `PATCH /users/me/status` — changement statut manuel (ONLINE/AWAY/DND/OFFLINE)
- [ ] Auto-status `IN_GAME` : émis via WebSocket quand un user rejoint une session active
- [ ] Commit : `feat: WebSocket real-time + user status updates`

---

## Sprint 4 — Games (IGDB) + Social complet (semaines 9–10)

> Catalogue de jeux complet, gestion des flocks, profils.

### P1 — GameModule (IGDB)

- [ ] `IgdbService` : auth Twitch (client credentials, cache token), `searchGames(q, platforms)`, `getGameById(igdbId)` — champs : `id, name, slug, cover.url, genres.name, multiplayer_modes`
- [ ] `GameModule` use cases : `SearchGamesUseCase` (proxy + cache in-memory 1h), `GetGameByIdUseCase`, `ToggleFavoriteGameUseCase` (table `user_game_favorites`), `GetUserFavoriteGamesUseCase`
- [ ] Endpoints : `GET /games?q=&platforms=`, `GET /games/:igdbId`, `POST /games/:igdbId/favorite`, `DELETE /games/:igdbId/favorite`, `GET /users/me/favorite-games`
- [ ] Tests : `IgdbService` (mock HTTP client), `SearchGamesUseCase`
- [ ] Commit : `feat: IGDB game search + user favorites`

### P2 — Mobile : Jeux + Amis + Profil

- [ ] Composant `GameCard` (cover 3:4, gradient overlay, icône Star Phosphor filled/outline)
- [ ] Composant `FilterChip`, `SearchBar`
- [ ] Écran Jeux (DESIGN §4.4) : SearchBar debounce, FilterChips, Favoris, Catalogue scroll infini
- [ ] Composant `FriendRow`, `FriendRequestCard`, `BottomSheet`
- [ ] Écran Amis (DESIGN §4.5) : recherche, demandes en attente, En ligne / Hors ligne, bottom sheet actions (voir profil / bloquer)
- [ ] Écran `profile/[id].tsx` : avatar, username, statut, jeux favoris, bouton Ajouter/Déjà ami
- [ ] Commit : `feat: games screen + friends screen + user profile`

### P3 — FlockModule + BlockUserUseCase

- [ ] `FlockModule` : `CreateFlockUseCase`, `JoinFlockUseCase` (via inviteCode), `LeaveFlockUseCase`, `GetUserFlocksUseCase`, `UpdateFlockUseCase`, `KickMemberUseCase`
- [ ] `BlockUserUseCase` (via FriendshipModule) — statut `BLOCKED`, exclusion de tous les Honks et résultats de recherche
- [ ] Endpoint recherche users : `GET /users/search?q=` (pour "Ajouter un ami")
- [ ] Endpoints : `POST /flocks`, `GET /flocks/:id`, `POST /flocks/join`, `GET /users/me/flocks`, `PATCH /flocks/:id`, `DELETE /flocks/:id/members/:userId`
- [ ] Commit : `feat: flock module + block user + user search`

---

## Sprint 5 — Sécurité & Observabilité (semaines 11–12)

> Production-ready sur la sécurité et le monitoring. Exigences projet.md couvertes.

### P1 — Sécurité API

- [ ] Rate limiting : `@nestjs/throttler` — global 100 req/min, `/auth/*` 10 req/min, `/auth/login` 5 req/min
- [ ] `helmet` : headers HTTP sécurisés (CSP, HSTS, X-Frame-Options, X-Content-Type)
- [ ] Validation : `class-validator` + `class-transformer` sur tous les DTOs entrants
- [ ] Index PostgreSQL sur colonnes requêtées : `honks.status`, `honks.expires_at`, `honk_recipients.user_id`, `friendships.requester_id`, `sessions.status`, `users.email`
- [ ] Health check : `GET /health` → ping DB, uptime, version
- [ ] Logger structuré : `nestjs-pino` avec correlation ID injecté dans chaque requête
- [ ] Commit : `feat: rate limiting + helmet + input validation + DB indexes + health check + structured logs`

### P2 — Mobile : Paramètres + Flock screen + Session screen

- [ ] Écran Paramètres (DESIGN §4.8) : profil card (avatar éditable via `expo-image-picker`), sélecteur statut, toggles notifications, comptes liés, langue, version, danger zone
- [ ] Écran `flocks/[id].tsx` : membres + rôles, bouton Honker le Flock, actions admin
- [ ] Écran `session/[id].tsx` : AvatarStack participants, bouton Inviter, bouton Quitter
- [ ] Empty states et skeleton screens pour toutes les sections
- [ ] Commit : `feat: settings + flock + session screens + empty states + skeletons`

### P3 — Observabilité complète

- [ ] Déployer **GlitchTip** (ou Sentry self-hosted) sur VPS : `docker-compose.monitoring.yml`
  ```yaml
  services:
    glitchtip:
      image: glitchtip/glitchtip
      environment: { SECRET_KEY: "${GLITCHTIP_SECRET}", DATABASE_URL: "postgres://..." }
      ports: ["8000:8000"]
  ```
- [ ] Intégrer SDK Sentry côté API (`@sentry/node`) et mobile (`@sentry/react-native`) avec les DSN
- [ ] Déployer **Uptime Kuma** sur VPS, ajouter monitors : `api.honks.app/health`, `preprod.api.honks.app/health`
- [ ] Configurer alerting Uptime Kuma (email ou webhook Discord) si service down > 2min
- [ ] Déployer **Umami** (analytics) sur VPS, créer site "Honks" et "Honks Preprod"
- [ ] Tracker events côté mobile : `screen_view` (expo-router), `honk_sent`, `honk_responded`
- [ ] Tracker events côté API : `user_registered`, `session_created`, `honk_created`
- [ ] Commit : `infra: GlitchTip + Uptime Kuma + Umami deployed and wired`

---

## Sprint 6 — Tests + IaC + Backup (semaines 13–14)

> Qualité, résilience, reproductibilité. Exigences projet.md : tests, IaC, backup 3-2-1.

### P1 — Tests unitaires + fonctionnels API

- [ ] Tests unitaires (jest) pour tous les use cases restants non testés : `FlockModule`, `SessionModule`, `GameModule`
- [ ] Tests fonctionnels (supertest + base de données de test) :
  - `POST /auth/register` → 201 + token
  - `POST /auth/login` → 200 token, puis 5 échecs → 423 locked
  - `POST /honks` → 201 + recipients créés
  - `PATCH /honks/:id/respond` (HONK_BACK) → session créée automatiquement
  - `GET /games?q=valorant` → résultats IGDB
- [ ] Couverture cible : 70% sur `domain/` et `application/`
- [ ] Commit : `test: unit + functional tests for all modules`

### P2 — Tests interface mobile + Accessibilité

- [ ] Configurer **Maestro** pour les tests interface mobile :
  ```yaml
  # .maestro/login.yaml
  appId: com.honks.app
  ---
  - launchApp
  - tapOn: "Email"
  - inputText: "thomas@example.com"
  - tapOn: "Mot de passe"
  - inputText: "TestPass123!"
  - tapOn: "SE CONNECTER"
  - assertVisible: "Bonsoir"
  ```
- [ ] Tests Maestro pour : login, register, envoi d'un Honk (flow complet 3 écrans), navigation tabs
- [ ] Audit accessibilité : ajouter `accessibilityLabel` sur tous les boutons et icônes interactifs, contraste couleurs (WCAG AA minimum), support taille de police système
- [ ] Commit : `test: Maestro interface tests + accessibility labels`

### P3 — IaC (Ansible) + Backup 3-2-1

- [ ] Créer **Ansible playbook** `infra/ansible/playbook.yml` reproductible :
  ```yaml
  - hosts: vps
    tasks:
      - name: Install Docker
      - name: Install Docker Compose
      - name: Configure UFW firewall
      - name: Deploy Nginx config
      - name: Run Certbot SSL
      - name: Deploy monitoring stack
  ```
- [ ] Documenter : `README` `infra/` avec instructions `ansible-playbook`
- [ ] Script backup PostgreSQL : `infra/scripts/backup.sh` — `pg_dump` → fichier compressé `.sql.gz`
- [ ] Politique **3-2-1** :
  - Sauvegarde 1 : volume Docker local sur VPS (`/srv/honks/backups/`)
  - Sauvegarde 2 : transfert sur second disque / Volume Block Storage du provider
  - Sauvegarde 3 : upload vers bucket S3 externe (AWS ou Cloudflare R2)
- [ ] Cron job sur VPS : backup quotidien à 3h du matin, rétention 30 jours
- [ ] Tester la restauration (`pg_restore`) pour valider que le backup fonctionne
- [ ] Commit : `infra: Ansible playbook + 3-2-1 backup automation`

---

## Sprint 7 — Préprod complète + QA (semaines 15–16) 🎯 DEMO #2

> L'application tourne end-to-end en préprod. Tous les flows métier validés sur device.

### P1 — Migrations + Seed + API final

- [ ] Finaliser toutes les migrations TypeORM dans l'ordre (FK, constraints, indexes)
- [ ] Script seed préprod : 3 users (dont admin), 5 jeux favoris, 2 flocks (1 privé, 1 public), 3 honks actifs, 1 session
- [ ] Créer `docker-compose.preprod.yml` :
  ```yaml
  services:
    api:
      image: registry.honks.app/honks-api:preprod
      restart: unless-stopped
      env_file: .env.preprod
    postgres:
      image: postgres:16-alpine
      restart: unless-stopped
      volumes: ["pgdata_preprod:/var/lib/postgresql/data"]
  ```
- [ ] Pipeline CD GitHub Actions : build image Docker → push vers `registry.honks.app` → SSH deploy preprod au merge sur `develop`
  ```yaml
  - name: Build and push
    run: |
      docker build -t registry.honks.app/honks-api:preprod ./apps/api
      docker push registry.honks.app/honks-api:preprod
  - name: Deploy preprod
    run: ssh deploy@vps "cd /srv/honks/preprod && docker compose pull && docker compose up -d"
  ```
- [ ] Commit : `infra: preprod CD pipeline + docker compose preprod`

### P2 — EAS Build + QA Device

- [ ] Configurer `eas.json` :
  ```json
  {
    "build": {
      "development": { "developmentClient": true },
      "preview": { "distribution": "internal", "env": { "API_URL": "https://preprod.api.honks.app" } },
      "production": { "env": { "API_URL": "https://api.honks.app" } }
    }
  }
  ```
- [ ] `eas build --profile preview --platform android` → APK distribué à l'équipe
- [ ] Tester sur device physique les flows critiques :
  - [ ] Login email + OAuth Google
  - [ ] Magic link reçu et cliqué
  - [ ] 2FA activation + connexion avec TOTP
  - [ ] Envoyer un Honk (flow 3 écrans) + réception push
  - [ ] Répondre HONK BACK → session créée → rejoindre
  - [ ] Inviter un ami dans la session
  - [ ] Changer le statut → visible chez les amis en temps réel
- [ ] Corriger tous les bugs critiques identifiés
- [ ] Commit : `fix: QA sprint 7 bug fixes`

### P3 — Monitoring préprod + Documentation dev

- [ ] Configurer Uptime Kuma monitor sur préprod + `api.honks.app/health`
- [ ] Configurer Umami pour préprod (site séparé)
- [ ] Vérifier GlitchTip : tester un crash volontaire en préprod → apparaît dans le dashboard
- [ ] Rédiger `README.md` racine : présentation projet, architecture, `docker compose up` dev, déploiement
- [ ] Swagger API : activer `@nestjs/swagger` → accessible sur `preprod.api.honks.app/docs`
- [ ] Commit : `docs: README + Swagger + monitoring preprod configured`

---

## Sprint 8 — RGPD + Legal + Polish (semaines 17–18)

> Conformité CNIL/RGPD, pages légales, polish UI final.

### P1 — RGPD + Sécurité finale

- [ ] Endpoint `POST /users/me/export` — export des données utilisateur (JSON RGPD) : profil, amis, honks, sessions
- [ ] Endpoint `DELETE /users/me` — suppression totale du compte (soft-delete → hard-delete après 30 jours)
- [ ] Anonymisation des données dans les logs (PII masqué)
- [ ] Table `DataConsent` : enregistrer la date de consentement cookie/CGU au premier login
- [ ] Audit sécurité final : revoir les headers Nginx, CORS strict (domaines autorisés uniquement), pas de secrets en clair dans les logs
- [ ] Commit : `feat: RGPD data export/delete + consent tracking + security audit`

### P2 — Pages légales + Cookie consent mobile

- [ ] Créer écran `app/legal/cgu.tsx` (CGU — Conditions Générales d'Utilisation)
- [ ] Créer écran `app/legal/privacy.tsx` (Politique de confidentialité + Cookies)
- [ ] Créer écran `app/legal/contact.tsx`
- [ ] Bannière cookie consent au premier lancement (modal bottom sheet) : accepter / refuser / paramétrer
- [ ] Ajouter lien vers CGU dans l'écran Register (checkbox "J'accepte les CGU")
- [ ] Haptics sur les actions principales (`expo-haptics`)
- [ ] Revue UI finale : overflow text, alignements, safe areas iOS/Android, dark mode
- [ ] Commit : `feat: legal screens + cookie consent + UI final polish`

### P3 — Hardening production + Backup vérification

- [ ] Créer `docker-compose.prod.yml` (identique préprod, secrets prod séparés, DB prod dédiée)
- [ ] Test de restauration backup : restaurer la DB préprod depuis le backup S3 → vérifier intégrité
- [ ] Configurer rotation logs Nginx et API (max 100 Mo par fichier, 7 jours de rétention)
- [ ] Documenter la politique de sauvegarde dans le README
- [ ] Commit : `infra: production compose + backup restore tested + log rotation`

---

## Sprint 9 — Production + Store (semaines 19–20) 🏁 LIVRAISON

> Mise en production, soumission stores, livrable archivé.

### P1 — Deploy production

- [ ] Appliquer toutes les migrations sur la DB prod
- [ ] Premier déploiement production : `docker compose -f docker-compose.prod.yml up -d`
- [ ] Vérifier SSL prod, health check vert, Uptime Kuma vert
- [ ] Pipeline CD production : branche `main` → build image → tag `:latest` → deploy prod (approbation manuelle)
- [ ] Smoke test prod : register, login, envoyer un Honk, recevoir push
- [ ] Commit : `infra: production deployment`

### P2 — Store Submission

- [ ] Créer assets stores : icon 1024×1024, screenshots ×5 (Android + iOS), description FR + EN, notes de version
- [ ] `eas build --profile production --platform all`
- [ ] Soumettre sur **Google Play** (internal testing track)
- [ ] Soumettre sur **TestFlight** (iOS beta)
- [ ] Commit : `chore: store assets + production builds submitted`

### P3 — Livrable final + Présentation

- [ ] Vérifier que le `.git` complet est dans l'archive livrée (historique de contributions)
- [ ] Vérifier équité contributions GitHub (commits par membre visible dans le graph)
- [ ] Documentation finale `README.md` : installation locale en 3 commandes (`git clone`, copier `.env.example`, `docker compose up`)
- [ ] Préparer la démo de présentation : storyboard des 4 flows métier (PRD §5)
- [ ] Archiver le projet (`.zip` ou tarball) + uploader sur MyGES
- [ ] Commit : `docs: final documentation + project archive ready`

---

## Couverture des exigences projet.md

| Exigence | Sprint |
|---|---|
| Inscription / Connexion / Reset password | S1 |
| Mot de passe fort + expiry 60j | S1 |
| Brute force lockout | S1 |
| OAuth2 (Google, Discord) | S1 |
| Magic Link | S1 |
| 2FA TOTP | S1 |
| Docker + VPS | S0 |
| Docker Registry auto-hébergé | S0 |
| Firewall (UFW) | S0 |
| IaC (Ansible) | S6 |
| Tests unitaires | S2→S6 |
| Tests fonctionnels | S6 |
| Tests interface | S6 |
| Nom de domaine + SSL | S0 |
| Health check containers (Uptime Kuma) | S5 |
| Signalement erreurs (GlitchTip) | S5 |
| Analytique (Umami) | S5 |
| Backup 3-2-1 | S6 |
| GitHub Projects + Agile | S0 |
| RGPD + pages légales | S8 |
| Application mobile native (bonus) | S1→S9 |
| Store submission (bonus) | S9 |
| Clean Code + Documentation | tout |

---

## Récap charge par personne

| Sprint | P1 (Backend) | P2 (Mobile) | P3 (DevOps/Infra) |
|---|---|---|---|
| S0 | Architecture + Docker dev | Figma design system | VPS + registry + CI |
| S1 | User + Auth email + tests | Expo + login/register | OAuth + magic link + 2FA |
| S2 | Honk + Session noyau | Dashboard + Tab Honks | Push notifications + Friendship |
| S3 | Session complet | Honk flow 3 écrans | WebSocket real-time |
| S4 | IGDB + GameModule | Jeux + Amis + Profil | FlockModule + Block |
| S5 | Rate limit + sécurité + indexes | Paramètres + Flock + Session screens | GlitchTip + Uptime Kuma + Umami |
| S6 | Tests unitaires + fonctionnels | Tests Maestro + accessibilité | Ansible + backup 3-2-1 |
| S7 | Migrations + seed + CD préprod | EAS build + QA device | Monitoring + README + Swagger |
| S8 | RGPD + export/delete | Legal screens + cookie consent + polish | Hardening prod + backup test |
| S9 | Deploy production | Store submission | Livrable + présentation |
