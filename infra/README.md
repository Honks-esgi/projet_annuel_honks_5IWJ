# Infrastructure

- `swarm/` : déploiement Docker Swarm + Traefik (HTTPS Let's Encrypt).
- `k8s/` : déploiement K3s (manifests kustomize et script `setup.sh`).
- `ansible/`, `backup/` : à faire.

Les images sont construites et poussées par la CI (`.github/workflows/cd.yml`).

## Docker Swarm

Sur le serveur, après `docker swarm init` :

```bash
cd infra/swarm
cp swarm.env.example swarm.env    # renseigner DOMAIN, ACME_EMAIL, REGISTRY, TAG
set -a && . ./swarm.env && set +a

# secrets générés une seule fois
for s in postgres_password jwt_secret jwt_refresh_secret redis_password; do
  openssl rand -base64 48 | tr -d '\n' | docker secret create "$s" -
done

docker stack deploy -c stack-proxy.yml proxy
docker stack deploy --with-registry-auth -c stack-app.yml honks
```

## K3s

```bash
./infra/k8s/setup.sh master                  # premier nœud
./infra/k8s/setup.sh worker <IP_MASTER> <TOKEN>
./infra/k8s/setup.sh cluster                 # opérateurs (CloudNativePG, cert-manager)
DB_PASSWORD=… JWT_SECRET=… JWT_REFRESH_SECRET=… GRAFANA_ADMIN_PASSWORD=… ./infra/k8s/setup.sh secrets
./infra/k8s/setup.sh deploy <tag>            # ex. sha-1a2b3c4
```
