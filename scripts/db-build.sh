#!/usr/bin/env bash
# Génère bench_core au complet (environ 6 millions de rangées), puis pose la variante A.
set -euo pipefail
cd "$(dirname "$0")/.."
free_gb=$(df -g . | awk 'NR==2 {print $4}')
if [ "$free_gb" -lt 12 ]; then echo "Moins de 12 Go libres ($free_gb) : arrêt avant de générer les données." >&2; exit 1; fi
for file in database/[0-9]*.sql; do
  SECONDS=0; scripts/sql.sh "$(basename "$file")"; echo "$(basename "$file") : ${SECONDS} s"
done
scripts/sql.sh variants/a.sql
