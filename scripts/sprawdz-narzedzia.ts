// Sprawdza pasek „Czego potrzebujesz?” na /narzedzia: node --no-warnings scripts/sprawdz-narzedzia.ts
import assert from "node:assert/strict";
import { askTool, findTool, tools } from "../src/lib/tools.ts";

const cases: [string, string | null][] = [
  ["ramka do ogłoszeń", "pixel-ramki"],
  ["ramka do ogloszen", "pixel-ramki"],
  ["ile kosztuje kod", "cennik"],
  ["model miecza do ręki", "modele-3d"],
  ["skrzynia na klucze w 3d", "modele-3d"],
  ["prefix rangi VIP", "prefixy"],
  ["napis pikselowy", "napis-pikselowy"],
  ["pikselowa ikona miecza", "pixel-icon"],
  ["ikonki do sklepu", "pixel-icon"],
  ["logo serwera", "napis-3d"],
  ["coś zupełnie innego", null],
];
for (const [q, want] of cases) assert.equal(askTool(q), want, q);
for (const [, key] of cases) if (key && key !== "cennik") assert.ok(findTool(key), key);
assert.equal(new Set(tools.map((t) => t.key)).size, tools.length, "klucze narzędzi muszą być różne");
console.log(`ok: ${cases.length} zapytań`);
