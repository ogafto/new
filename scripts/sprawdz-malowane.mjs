// Kontrola ikon malowanych bez AI: node scripts/sprawdz-malowane.mjs
import assert from "node:assert";
import Malowane from "../src/lib/pixel/malowane.js";
import przyklady from "../src/lib/pixel/malowane.json" with { type: "json" };
import { losujStyl, STYLE, SYSTEM, zadanie } from "../src/app/api/ikona/polecenie.ts";

for (const g of przyklady) {
  const s = Malowane.sprawdz(g), n = Malowane.STYLE[g.styl].n;
  assert(s.ok, `${g.nazwa}: ${s.bledy}`);
  const { data, width } = Malowane.rysuj(s.ikona);
  assert.equal(width, n);
  assert(data.every((v, i) => i % 4 < 3 || v === 0 || v === 255), `${g.nazwa}: półprzezroczyste piksele`); // bez poświaty
  // obrys zamyka rysunek: żaden namalowany piksel nie styka się bokiem z tłem
  s.ikona.mapa.forEach((r, y) => [...r].forEach((z, x) => z === "." || [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => assert.equal(data[((y + b) * n + x + a) * 4 + 3], 255, `${g.nazwa}: dziura w obrysie`))));
}

// złe odpowiedzi AI wracają z listą błędów, a nie z wyjątkiem
const g = przyklady[0], zle = (zmiana) => assert(Malowane.sprawdz({ ...g, ...zmiana }).bledy.length, JSON.stringify(zmiana).slice(0, 80));
zle({ styl: "constructor" }); zle({ mapa: undefined }); zle({ mapa: g.mapa.slice(1) }); zle({ kolory: {} }); zle({ mapa: g.mapa.map((r) => r.replace(/\S/g, ".")) });
zle({ kolory: Object.fromEntries(Object.keys(g.kolory).map((z) => [z, "red"])) }); zle({ kolory: Object.fromEntries(Object.keys(g.kolory).map((z) => [z, "#808080"])) });

// trzy ostatnie style nigdy się nie powtarzają, a każdy styl w końcu wypada
const byly = [], ile = {};
for (let i = 0; i < 2000; i++) { const styl = losujStyl(byly); assert(!byly.slice(0, 3).some((b) => b.styl === styl)); byly.unshift({ nazwa: "x", styl }); ile[styl] = (ile[styl] ?? 0) + 1; }
assert.deepEqual(Object.keys(ile).sort(), [...STYLE].sort());
assert(STYLE.every((s) => SYSTEM.includes(s)) && zadanie("miecz", byly.slice(0, 4)).startsWith("Ikona: miecz"));
console.log(`OK, ${przyklady.length} ikon, polecenie ${SYSTEM.length} znaków`);
