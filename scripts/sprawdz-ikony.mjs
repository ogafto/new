// Kontrola Pixel icon bez AI: node scripts/sprawdz-ikony.mjs
// Każda gotowa ikona musi przejść zasady stylu, a po zamianie na obrazek i ponownym odczycie zachować sylwetkę.
import assert from "node:assert";
import Styl from "../src/lib/pixel/styl.js";
import wczytaj from "../src/lib/pixel/wczytaj.js";
import gotowe from "../src/lib/pixel/ikony.json" with { type: "json" };
import Malowane from "../src/lib/pixel/malowane.js";
import malowane from "../src/lib/pixel/malowane.json" with { type: "json" };
import Ruch from "../src/lib/pixel/ruch.js";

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
// animacje w każdym stylu: 16 kwadratowych klatek nie mniejszych niż ikona, pełne albo puste piksele, każda klatka coś pokazuje;
// tekstura do Minecrafta ma bok podzielny przez 8, a nieznany ruch daje jedną klatkę
for (const obrazek of [...gotowe.slice(0, 4).map((g) => Styl.rysuj(g.mapa)), ...malowane.map((g) => Malowane.rysuj(g))]) {
  for (const ruch of Ruch.RUCHY) for (const doGry of [false, true]) {
    const f = Ruch.film(obrazek, ruch, doGry), d = f.W * f.H * 4;
    assert(f.klatek === 16 && f.W === f.H && f.W >= obrazek.width && f.data.length === d * 16, `${ruch}: zły film`);
    if (doGry) assert(f.W % 8 === 0, `${ruch}: bok ${f.W} nie dzieli się przez 8`);
    assert(f.data.every((v, i) => i % 4 < 3 || v === 0 || v === 255), `${ruch}: półprzezroczyste piksele`);
    for (let k = 0; k < 16; k++) assert(f.data.subarray(k * d, (k + 1) * d).some((v, i) => i % 4 === 3 && v), `${ruch}: pusta klatka ${k}`);
  }
  assert.equal(Ruch.film(obrazek, "?", false).klatek, 1);
  // własna animacja od AI: gotowe klatki idą bez zmian i bez przesunięcia, ruch nic nie zmienia
  const inna = { ...obrazek, data: obrazek.data.map((v, i) => (i % 4 === 0 && obrazek.data[i + 3] ? 255 - v : v)) };
  for (const doGry of [false, true]) {
    const f = Ruch.film([obrazek, inna, obrazek], "obrot", doGry), d = f.W * f.H * 4;
    assert.equal(f.klatek, 3);
    assert.deepEqual(f.data.subarray(0, d), f.data.subarray(2 * d, 3 * d));
    assert.deepEqual(f.data.subarray(0, d), Ruch.film(obrazek, "brak", doGry).data);
    assert.notDeepEqual(f.data.subarray(0, d), f.data.subarray(d, 2 * d));
  }
}
console.log(`OK, ${gotowe.length} ikon, animacje w ${1 + new Set(malowane.map((g) => g.styl)).size} stylach`);
