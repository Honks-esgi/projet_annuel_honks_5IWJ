# Honks API (NestJS)

API REST du projet : authentification, profils, amis, jeux, Honks et sessions.

```bash
# depuis la racine du dépôt
docker compose up -d postgres && npm run db:migrate
npm run dev:api                      # http://localhost:3000/api/v1
```

## Organisation

| Dossier | Rôle |
|---|---|
| `src/auth` | Inscription, connexion (passport-local), JWT, refresh avec rotation, limitation de débit (`/auth/*`) |
| `src/users` | Profil (`/users/me`), recherche, DTO publics (`dto/user.mapper.ts` : aucun secret ne sort) |
| `src/friends` | Demandes d'ami, liste d'amis |
| `src/games` | Catalogue de jeux |
| `src/honks` | Création d'un Honk, réponses Honk back / No Honk (transaction + verrou de ligne) |
| `src/sessions` | Sessions créées par les réponses, départ, dissolution |
| `src/health`, `src/metrics` | `/health` (base de données + mémoire), `/metrics` (Prometheus, hors `/api`) |
| `src/config` | Validation des variables d'environnement, secrets `*_FILE` (Docker et K8s) |
| `src/common` | Décorateurs, filtre d'erreurs PostgreSQL → 409/422/400 |
| `src/database` | Data source TypeORM, migrations, `migrate.ts` (image), seeds |
| `test/` | Tests e2e sur PostgreSQL réel |

Le pipeline HTTP (helmet, CORS, `ValidationPipe` en `whitelist` +
`forbidNonWhitelisted`, sérialisation, filtre, préfixe `/api`, versioning `v1`)
est défini une seule fois dans `src/app.setup.ts`, et partagé par `main.ts` et
les tests e2e. Toutes les routes sont protégées par défaut (`JwtAuthGuard`
global) ; `@Public()` les ouvre explicitement.

## Scripts

| Commande | Effet |
|---|---|
| `npm run start:dev` | API en mode watch |
| `npm run build` / `npm run start:prod` | Compilation dans `dist/`, puis exécution |
| `npm run lint` · `npm run typecheck` · `npm run format:check` | Qualité (zéro avertissement) |
| `npm test` · `npm run test:cov` | Tests unitaires (+ couverture dans `coverage/`) |
| `npm run test:e2e` | Tests e2e : requiert `TEST_DATABASE_URL` (base **jetable**) |
| `npm run migration:run` / `migration:revert` | Appliquer ou annuler une migration |
| `npm run migration:generate -- src/database/migrations/Nom` | Générer une migration depuis les entités |
| `npm run migration:check` | Échoue si les entités et les migrations divergent |
| `npm run seed:demo` · `npm run seed:admin` | Comptes de démonstration / administrateur |

## Image Docker

```bash
docker build -f apps/api/Dockerfile -t honks-api .     # contexte = racine du dépôt
docker run --rm --env-file .env honks-api node dist/database/migrate.js   # migrations
docker run -p 3000:3000 --env-file .env honks-api                         # API
```

L'image finale est une image durcie (`dhi.io/node`) : non-root, sans shell,
avec uniquement les dépendances de production et un `HEALTHCHECK` sur `/health`.
