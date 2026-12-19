#!/usr/bin/env bash
# Exécute un fichier de database/ (chemin relatif) ou une requête (-Q) dans le conteneur SQL Server.
set -euo pipefail
password="${MSSQL_SA_PASSWORD:-ApiBench_Local1}"
run=(docker exec -i api-bench-mssql-1 /opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -P "$password" -I -b -W -s '|')
if [ "${1:-}" = "-Q" ]; then "${run[@]}" -d bench_core -Q "$2"
elif [ "${1:-}" = "-" ]; then "${run[@]}" -d bench_core
else "${run[@]}" -i "/database/$1"; fi
