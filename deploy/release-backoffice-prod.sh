#!/usr/bin/env bash
# Publica el backoffice sin cortes. Usa la herramienta del repo del backend (deploy/bluegreen), que
# es la misma para los dos. Guía: deploy/DEPLOY-PROD.md de ese repo.
#
#   deploy/release-backoffice-prod.sh          main del backoffice
#   deploy/release-backoffice-prod.sh COMMIT   con el commit de main fijado
#   deploy/release-backoffice-prod.sh cerrar|volver|estado
#
# Para publicar también el backend: deploy/release-backend-prod.sh COMMIT --backoffice=COMMIT, allí.
set -euo pipefail
publicar=${NVC_MULTI_REPO:-/var/www/newvillacarmen}/backend/deploy/bluegreen/publicar.sh
[ -x "$publicar" ] || { echo "!! no está $publicar: actualice antes el repo del backend" >&2; exit 1; }
case ${1:-} in
  cerrar | volver | estado | --help) exec "$publicar" "$@" ;;
  '' | --*) exec "$publicar" publicar --backoffice "$@" ;;
  *) exec "$publicar" publicar --backoffice="$1" "${@:2}" ;;
esac
