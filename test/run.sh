#!/bin/sh
# Draait elke camerastand als los proces, tegelijk.
cd "$(dirname "$0")/.." || exit 1
for c in recht onder schuin links boven ver; do node test/vision.test.js $c $1 | head -1 & done; wait
