# Docker & CI Workflow

## Vue d'ensemble

À chaque push sur GitHub, un workflow GitHub Actions construit les 3 images Docker en parallèle et les publie sur Docker Hub.

```
git push → GitHub Actions → build ×3 (parallel) → Docker Hub
                                 ├── jsankare/honks-api
                                 ├── jsankare/honks-web
                                 └── jsankare/honks-app
```

## Les 3 images

| App    | Stack            | Image Docker Hub        | Port |
|--------|------------------|-------------------------|------|
| API    | NestJS           | `jsankare/honks-api`    | 3000 |
| Web    | Next.js          | `jsankare/honks-web`    | 3001 |
| Mobile | Expo dev server  | `jsankare/honks-app`    | 8081 |

> Les Dockerfiles utilisent le contexte racine du repo (`.`) pour accéder aux packages `shared/`. Build multi-stage — les devDependencies n'entrent pas dans l'image finale.

## Versioning

Le fichier `VERSION` à la racine du repo est la source unique de vérité pour le numéro de version.

```
# VERSION
1.0.0
```

**Faire une release :**
1. Modifier `VERSION` → `1.1.0`
2. Commit + push
3. Le CI lit automatiquement `VERSION` et push les images avec le tag `1.1.0`
4. Mettre à jour `TAG=1.1.0` dans le `.env` du serveur cible

C'est tout — pas de git tag manuel, pas de variable à synchroniser.

## Stratégie de tags

| Événement Git             | Tags générés                                   |
|---------------------------|------------------------------------------------|
| Push sur `develop`/`main` | `latest`, `1.0.0`, `develop`, `sha-a1b2c3d`   |
| Push sur `feature/foo`    | `1.0.0`, `feature-foo`, `sha-a1b2c3d`         |
| Modification de `VERSION` | Rebuild de toutes les apps avec le nouveau tag |
| Tous les événements       | `sha-<short>` (toujours présent, immuable)     |

Le tag `sha-*` est l'identifiant immuable — il pointe toujours vers le commit exact.

## Utilisation locale avec Compose

Le `docker-compose.yml` lit une variable `TAG` pour savoir quelle image tirer (défaut : `latest`).

```bash
# Dernière version stable
docker compose up

# Version épinglée
TAG=1.0.0 docker compose up

# Version épinglée sur un SHA exact
TAG=sha-a1b2c3d docker compose up

# Images d'une branche spécifique
TAG=feature-auth docker compose up
```

Copier `.env.example` → `.env` et y mettre `TAG=...` pour ne pas avoir à le préfixer à chaque commande.

## Déclencher un build manuellement

GitHub → Actions → **Docker Build & Push** → **Run workflow**.

Le champ `app` accepte `api`, `web`, `mobile` ou `all`.

## Setup — à faire une fois

1. Créer un **token Docker Hub** : Account Settings → Security → New Access Token (Read, Write, Delete)
2. Ajouter deux **secrets GitHub** : Repo → Settings → Secrets and variables → Actions
   - `DOCKERHUB_USERNAME` = `jsankare`
   - `DOCKERHUB_TOKEN` = le token créé ci-dessus
3. **Premier push sur `develop`** → les 3 images arrivent sur Docker Hub avec le tag `latest`

## Fichiers

| Fichier                          | Rôle                                  |
|----------------------------------|---------------------------------------|
| `apps/api/Dockerfile`            | Image NestJS, multi-stage             |
| `apps/web/Dockerfile`            | Image Next.js, output standalone      |
| `apps/mobile/Dockerfile`         | Expo dev server                       |
| `.github/workflows/docker.yml`   | Pipeline CI/CD                        |
| `docker-compose.yml`             | Lancement local via Docker Hub        |
| `.dockerignore`                  | Exclusions du contexte de build       |
| `.env.example`                   | Template variables d'environnement    |
