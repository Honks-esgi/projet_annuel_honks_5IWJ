#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CNPG_VERSION=1.30.2
CERT_MANAGER_VERSION=v1.21.3
REGISTRY="${REGISTRY:-docker.io/jsankare}"

info()  { echo -e "\033[0;32m[INFO]\033[0m  $*"; }
error() { echo -e "\033[0;31m[ERROR]\033[0m $*" >&2; exit 1; }

usage() {
  cat <<USAGE
Usage: $0 <command> [args]

  master                       ON the master node: firewall + K3s server
  worker <MASTER_IP> <TOKEN>   ON each worker node: firewall + join the cluster
  cluster                      LOCALLY (kubectl configured): operators (CNPG, cert-manager)
  secrets                      LOCALLY: creates the Kubernetes secrets (reads env vars below)
  deploy <TAG>                 LOCALLY: migrations then rollout of image tag <TAG> (e.g. sha-1a2b3c4)

Env for "secrets": DB_PASSWORD, JWT_SECRET, JWT_REFRESH_SECRET, GRAFANA_ADMIN_PASSWORD
Env for "deploy":  REGISTRY (default docker.io/jsankare)
USAGE
  exit 1
}

firewall() {
  command -v ufw >/dev/null || { info "ufw not found: configure the firewall manually"; return; }
  sudo ufw default deny incoming
  sudo ufw default allow outgoing
  sudo ufw allow 22/tcp
  sudo ufw allow 80/tcp
  sudo ufw allow 443/tcp
  # private network only
  sudo ufw allow from "${CLUSTER_CIDR:-10.0.0.0/8}" to any port 6443 proto tcp
  sudo ufw allow from "${CLUSTER_CIDR:-10.0.0.0/8}" to any port 10250 proto tcp
  sudo ufw allow from "${CLUSTER_CIDR:-10.0.0.0/8}" to any port 8472 proto udp
  sudo ufw --force enable
}

cmd_master() {
  firewall
  curl -sfL https://get.k3s.io | sh -s - server --write-kubeconfig-mode 600
  until sudo k3s kubectl get nodes 2>/dev/null | grep -q " Ready"; do sleep 3; done
  info "Master ready. Join token (keep it secret):"
  sudo cat /var/lib/rancher/k3s/server/node-token
  info "kubeconfig: sudo cat /etc/rancher/k3s/k3s.yaml (replace 127.0.0.1 by the master IP)"
}

cmd_worker() {
  local master_ip="${1:-}" token="${2:-}"
  [[ -n "$master_ip" && -n "$token" ]] || usage
  firewall
  curl -sfL https://get.k3s.io | K3S_URL="https://${master_ip}:6443" K3S_TOKEN="$token" sh -
}

cmd_cluster() {
  kubectl cluster-info >/dev/null || error "kubectl cannot reach the cluster"
  info "CloudNativePG ${CNPG_VERSION}"
  kubectl apply --server-side -f "https://raw.githubusercontent.com/cloudnative-pg/cloudnative-pg/release-${CNPG_VERSION%.*}/releases/cnpg-${CNPG_VERSION}.yaml"
  info "cert-manager ${CERT_MANAGER_VERSION}"
  kubectl apply -f "https://github.com/cert-manager/cert-manager/releases/download/${CERT_MANAGER_VERSION}/cert-manager.yaml"
  kubectl wait --for=condition=available deployment --all -n cnpg-system --timeout=180s
  kubectl wait --for=condition=available deployment --all -n cert-manager --timeout=180s
  kubectl apply -f "$SCRIPT_DIR/namespaces.yaml"
}

cmd_secrets() {
  : "${DB_PASSWORD:?}" "${JWT_SECRET:?}" "${JWT_REFRESH_SECRET:?}" "${GRAFANA_ADMIN_PASSWORD:?}"
  [[ "$JWT_SECRET" != "$JWT_REFRESH_SECRET" ]] || error "JWT secrets must differ"
  kubectl apply -f "$SCRIPT_DIR/namespaces.yaml"
  kubectl create secret generic honks-secrets -n honks-app \
    --from-literal=DB_PASSWORD="$DB_PASSWORD" \
    --from-literal=JWT_SECRET="$JWT_SECRET" \
    --from-literal=JWT_REFRESH_SECRET="$JWT_REFRESH_SECRET" \
    --dry-run=client -o yaml | kubectl apply -f -
  kubectl create secret generic honks-db-credentials -n honks-db \
    --type=kubernetes.io/basic-auth \
    --from-literal=username=honks --from-literal=password="$DB_PASSWORD" \
    --dry-run=client -o yaml | kubectl apply -f -
  kubectl create secret generic grafana-admin -n honks-monitoring \
    --from-literal=admin-user=admin --from-literal=admin-password="$GRAFANA_ADMIN_PASSWORD" \
    --dry-run=client -o yaml | kubectl apply -f -
}

cmd_deploy() {
  local tag="${1:-}"
  [[ -n "$tag" ]] || usage
  info "Applying manifests"
  kubectl apply -k "$SCRIPT_DIR"
  kubectl wait --for=condition=Ready cluster/honks-db -n honks-db --timeout=300s

  info "Running migrations with ${REGISTRY}/honks-api:${tag}"
  kubectl delete job honks-migrate -n honks-app --ignore-not-found
  sed "s#IMAGE_PLACEHOLDER#${REGISTRY}/honks-api:${tag}#" "$SCRIPT_DIR/apps/api/migrate-job.yaml" | kubectl apply -f -
  kubectl wait --for=condition=complete job/honks-migrate -n honks-app --timeout=300s

  info "Rolling out ${tag}"
  kubectl set image deployment/honks-api api="${REGISTRY}/honks-api:${tag}" -n honks-app
  kubectl set image deployment/honks-web web="${REGISTRY}/honks-web:${tag}" -n honks-app
  kubectl rollout status deployment/honks-api -n honks-app --timeout=300s
  kubectl rollout status deployment/honks-web -n honks-app --timeout=300s
  info "Done: https://honks.fr — https://api.honks.fr/health"
}

[[ $# -ge 1 ]] || usage
case "$1" in
  master)  cmd_master ;;
  worker)  cmd_worker "${2:-}" "${3:-}" ;;
  cluster) cmd_cluster ;;
  secrets) cmd_secrets ;;
  deploy)  cmd_deploy "${2:-}" ;;
  *)       usage ;;
esac
