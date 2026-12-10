#!/bin/sh
# Render every room type's 360° panoramas and room photo at full resolution (≈45 min on an M4).
cd "$(dirname "$0")/../.." || exit 1
for r in corner-suite sky-suite deluxe-balcony valley-room; do
  blender -b --factory-startup -P scripts/blender/render_rooms.py -- "$r" --hero --res 4096x2048 --samples 64 2>&1 | grep -E "rendered|Error|Traceback"
done
echo ALL-DONE
