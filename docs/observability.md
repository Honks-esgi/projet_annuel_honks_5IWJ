# Observability

## Stack

| Service                      | URL                           |
|------------------------------|-------------------------------|
| Grafana                      | http://localhost:3002         |
| Prometheus                   | http://localhost:9090         |
| Prometheus (API SCRAP CHECK) | http://localhost:9090/targets |
| Loki                         | http://localhost:3100         |
| Tempo                        | http://localhost:3200         |

Credentials Grafana : `GRAFANA_USER` / `GRAFANA_PASSWORD` depuis `.env`.

## Démarrage

```bash
npm run docker:dev:up
```

Au premier démarrage, ajouter les datasources dans Grafana (**Connections → Data sources**) :

| Datasource | URL                         |
|------------|-----------------------------|
| Prometheus | http://prometheus:9090      |
| Loki       | http://loki:3100            |
| Tempo      | http://tempo:3200           |

## Générer des données

```bash
curl http://localhost:3000/
curl "http://localhost:3000/?source=honks-mobile"
```

## Vérifier

**Metrics** → `http://localhost:3000/metrics` doit retourner du texte Prometheus.

**Grafana Explore :**

- Loki → `{app="honks-api"}`
- Prometheus → `process_cpu_user_seconds_total`
- Tempo → Search → Service Name : `honks-api`

## Mobile (appareil physique)

`EXPO_PUBLIC_API_URL` dans `.env` doit pointer vers l'IP LAN de la machine host, pas `api:3000`.
