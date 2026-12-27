#!/usr/bin/env sh
# Dumps the local database. Restore: podman exec -i cs-atlas-db pg_restore -U postgres -d atlas --clean --if-exists < FILE
set -eu
mkdir -p backups
out="backups/atlas-$(date +%Y%m%d-%H%M%S).dump"
podman exec cs-atlas-db pg_dump -U postgres -Fc atlas > "$out"
echo "$out"
