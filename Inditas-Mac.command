#!/bin/bash
set -euo pipefail

DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
TARGET="$DIR/index.html"

if [ ! -f "$TARGET" ]; then
  echo "Hiba: nem talalhato az index.html fajl ebben a mappaban: $DIR"
  read -r -p "Nyomj Entert a bezarashoz..."
  exit 1
fi

echo "K-POP BEATLINE megnyitasa az alapertelmezett bongeszoben..."
open "$TARGET"
