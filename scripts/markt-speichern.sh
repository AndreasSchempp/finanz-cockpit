#!/usr/bin/env bash
# Speichert public/markt.json auf main. Ist main inzwischen weiter, wird auf dem neuen Stand neu angesetzt statt zusammengeführt.
set -euo pipefail
neu=$(mktemp); cp public/markt.json "$neu"
node -e 'JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"))' "$neu"
for _ in 1 2 3; do
  git fetch -q origin main && git reset -q --hard FETCH_HEAD
  cp "$neu" public/markt.json; git add public/markt.json
  if git diff --cached --quiet; then exit 0; fi
  git commit -qm "Marktdaten aktualisieren"
  if git push -q origin HEAD:main; then exit 0; fi
  sleep 2
done
echo "Marktdaten konnten nicht gespeichert werden, werden aber veröffentlicht."
