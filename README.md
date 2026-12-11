# Honks

[![CI](https://github.com/Honks-esgi/projet_annuel_honks_5IWJ/actions/workflows/ci.yml/badge.svg)](https://github.com/Honks-esgi/projet_annuel_honks_5IWJ/actions/workflows/ci.yml)

Honks sert à savoir qui est dispo pour jouer. Tu choisis un jeu, tu envoies un
« Honk » à tes amis, ils répondent **Honk back** (je viens) ou **No Honk**, et
une session se crée avec ceux qui ont dit oui.

Projet annuel ESGI 5IWJ — Florent Grondin, Jordan Sankare, Louis-Martin Vanderlynden.

| Dossier | Contenu |
|---|---|
| `apps/api` | API NestJS + PostgreSQL |
| `apps/mobile` | Application Expo (React Native) |
| `apps/web` | Site vitrine Next.js |
| `infra` | Déploiement (Docker Swarm, K3s) |

## Fonctionnalités

- Envoi de Honks vers des amis pour les inviter a jouer
- Reponse Honk back / No Honk, creation automatique de session
- Chat direct entre amis
- Gestion des flocks (groupes d'amis)
- Jeux favoris par utilisateur
- Statut en ligne / AFK / hors ligne en temps reel (WebSocket)
- Notifications push (Expo)
- Upload d'avatar, profil editable
- Rate limiting sur les routes d'authentification
- Metriques Prometheus (`/metrics`), healthcheck (`/health`)
- Nettoyage automatique des Honks expires (cron horaire)

## Prérequis

- Node.js 22.12 ou plus, npm 10 ou plus
- Docker Desktop
- Pour le téléphone : l'application **Expo Go**, sur le même Wi-Fi que le PC

## Lancer le projet en local

```bash
npm ci
cp .env.example .env
```

Dans `.env`, mettre deux valeurs différentes et longues pour `JWT_SECRET` et
`JWT_REFRESH_SECRET` (le reste peut rester tel quel en local) :

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Puis :

```bash
docker compose up -d postgres   # base de données
npm run db:migrate              # crée les tables
npm run db:seed                 # comptes de démo alice, bob, chloe
npm run dev:api                 # API sur http://localhost:3000
```

Comptes de démo (déjà amis entre eux) : `alice`, `bob`, `chloe`, mot de passe `Honks-Demo-2026!`.

Dans un autre terminal :

```bash
npm run dev:web                 # site sur http://localhost:3001
npm run dev:mobile              # application (QR code Expo)
```

Pour tout lancer dans Docker à la place (API + base + site) :
`docker compose up -d --build`, puis `docker compose exec api npm run seed:demo`.

## Tester l'application sur un téléphone

1. Récupérer l'adresse IP du PC sur le Wi-Fi : `ipconfig` (ligne « Adresse IPv4 »).
2. Créer `apps/mobile/.env` avec cette adresse (pas `localhost`) :
   ```
   EXPO_PUBLIC_API_URL=http://192.168.1.42:3000
   ```
3. `npm run dev:mobile`, puis scanner le QR code avec Expo Go (Android) ou l'appareil photo (iPhone).
4. Se connecter avec `alice`. Sur un deuxième téléphone, ou dans le navigateur
   (touche `w` dans le terminal Expo), se connecter avec `bob` et lui envoyer un Honk.

Si le téléphone n'arrive pas à joindre l'API, autoriser Node.js dans le pare-feu
Windows (réseau privé, port 3000).

## Tests

```bash
npm run lint
npm run typecheck
npm test                        # tests unitaires API + mobile
```

Les tests e2e de l'API ont besoin d'une base vide dédiée :

```bash
docker run -d --rm --name honks-test-db -e POSTGRES_PASSWORD=test -p 55432:5432 postgres:18-alpine
TEST_DATABASE_URL=postgresql://postgres:test@localhost:55432/postgres npm run test:e2e
docker stop honks-test-db
```

## Variables d'environnement notables

| Variable | Description | Defaut |
|---|---|---|
| `JWT_SECRET` | Secret access token (obligatoire) | |
| `JWT_REFRESH_SECRET` | Secret refresh token (obligatoire) | |
| `JWT_EXPIRES_IN` | Duree access token | `15m` |
| `THROTTLE_AUTH_LIMIT` | Max tentatives login/register par fenetre | `5` |
| `THROTTLE_AUTH_TTL_MS` | Fenetre de rate limiting auth (ms) | `60000` |
| `TRUST_PROXY` | Activer si derriere un reverse proxy | |

## Contribuer

Une branche par tâche, une PR vers `develop`, une relecture par quelqu'un
d'autre et la CI au vert avant de fusionner.
