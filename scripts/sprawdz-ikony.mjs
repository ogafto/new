// Kontrola Pixel icon bez AI: node scripts/sprawdz-ikony.mjs
// Każda gotowa ikona musi przejść zasady stylu, a po zamianie na obrazek i ponownym odczycie zachować sylwetkę.
import assert from "node:assert";
import Styl from "../src/lib/pixel/styl.js";
import wczytaj from "../src/lib/pixel/wczytaj.js";
import gotowe from "../src/lib/pixel/ikony.json" with { type: "json" };

// to samo, co robi przeglądarka przy pobieraniu ×8
const powieksz = ({ data, width: w }, k) => ({ width: w * k, height: w * k, data: Uint8ClampedArray.from({ length: (w * k) ** 2 * 4 }, (_, i) => data[(Math.floor(i / 4 / (w * k) / k) * w + Math.floor(((i >> 2) % (w * k)) / k)) * 4 + (i % 4)]) });
const ile = (m) => m.join("").replace(/[.#d]/g, "").length; // ciemne oczy i otwory mają kolor obrysu, odczyt może je uznać za tło

for (const { nazwa, mapa } of gotowe) {
  assert(Styl.sprawdz(mapa).ok, `${nazwa}: ${Styl.sprawdz(mapa).bledy}`);
  for (const nr of Styl.STYLE.keys()) {
    // bez poświaty: piksel jest pełny albo pusty
    assert(Styl.rysuj(mapa, nr).data.every((v, i) => i % 4 < 3 || v === 0 || v === 255), `${nazwa}, styl ${nr + 1}: półprzezroczyste piksele`);
    for (const skala of [1, 8]) {
      const m = wczytaj(powieksz(Styl.rysuj(mapa, nr), skala));
      assert(Math.abs(ile(m) - ile(mapa)) <= ile(mapa) * 0.1, `${nazwa}, styl ${nr + 1} ×${skala}: ${ile(mapa)} px, po odczycie ${ile(m)}`);
    }
  }
}
assert.equal(wczytaj({ data: new Uint8ClampedArray(16 * 16 * 4), width: 16, height: 16 }), null);
// zdjęcie 2048 px bez kratki: ma się odczytać szybko, bo liczy to serwer
const start = performance.now(), szum = { width: 2048, height: 2048, data: Uint8ClampedArray.from({ length: 2048 * 2048 * 4 }, (_, i) => (i % 4 === 3 ? 255 : (i * 7919) % 251)) };
assert.equal(wczytaj(szum)?.length, 16);
assert(performance.now() - start < 5000, "odczyt dużego obrazka trwa za długo");
console.log(`OK, ${gotowe.length} ikon`);
