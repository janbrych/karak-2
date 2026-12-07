#!/bin/sh
# Portréty do HUD (krok 5.7): výřez ze středu náhledů z Blenderu → client/public/portraits/<jméno>.jpg (128 px).
# Spuštění: sh tools/portraits.sh   (macOS – používá vestavěný `sips`)
set -e
cd "$(dirname "$0")/.."
mkdir -p client/public/portraits
for f in mirra borek vesna kamenec zar sedka bedla oblacek had kostlivec mimik obr matka queen; do
  sips -s format jpeg -s formatOptions 82 -c 270 270 --cropOffset 100 121 "docs/img/models/$f.png" \
    --out "client/public/portraits/$f.jpg" >/dev/null
  sips -Z 128 "client/public/portraits/$f.jpg" >/dev/null
done
ls client/public/portraits
