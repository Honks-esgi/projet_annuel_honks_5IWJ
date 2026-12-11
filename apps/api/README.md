# API Honks (NestJS)

API REST sous `/api/v1`, avec un endpoint de santé `/health`. Un module par domaine dans `src/` :
`auth`, `users`, `friends`, `games`, `honks`, `sessions`.

Toutes les routes demandent un JWT, sauf celles marquées `@Public()`.

## Commandes

Depuis la racine du dépôt (ou avec `npm run <script>` dans `apps/api`) :

| Commande | Effet |
|---|---|
| `npm run dev:api` | Lance l'API en mode watch |
| `npm run db:migrate` | Applique les migrations |
| `npm run db:seed` | Crée les comptes de démo |
| `npm test --workspace apps/api` | Tests unitaires |
| `npm run test:e2e` | Tests e2e (besoin de `TEST_DATABASE_URL`, voir le README racine) |

Après une modification d'entité, générer une migration :

```bash
npm run migration:generate --workspace apps/api -- src/database/migrations/NomDeLaMigration
```

`npm run migration:check` échoue si les entités et les migrations ne correspondent plus (vérifié en CI).
