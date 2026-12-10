/**
 * Writes assets-src/rooms/layouts.json: the room layouts (scripts/room-layouts.mjs)
 * for the Blender renderer (scripts/blender/render_rooms.py), which builds each
 * room type in 3D and renders its 360° panoramas from the tour viewpoints.
 *   node scripts/export-room-layouts.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LAYOUTS, CEILING, DOOR_HEAD } from './room-layouts.mjs';

const out = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'assets-src', 'rooms', 'layouts.json');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ ceiling: CEILING, doorHead: DOOR_HEAD, rooms: LAYOUTS }, null, 1));
console.log('wrote', out);
