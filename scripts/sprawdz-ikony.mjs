// Kontrola Pixel icon bez AI: node scripts/sprawdz-ikony.mjs
// Każda gotowa ikona musi przejść zasady stylu, a po zamianie na obrazek i ponownym odczycie zachować sylwetkę.
import assert from "node:assert";
import Styl from "../public/tools/generator-ikon/styl.js";
import wczytaj from "../public/tools/generator-ikon/wczytaj.js";
import gotowe from "../public/tools/generator-ikon/gotowe.json" with { type: "json" };

// najprostsze płótno, jakiego potrzebuje Styl.rysuj
global.document = {
  createElement: () => {
    const c = { width: 0, height: 0 };
    let kolor;
    c.getContext = () => ({
      set fillStyle(v) { kolor = [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)); },
      fillRect(x, y, w, h) {
        c.data ||= new Uint8ClampedArray(c.width * c.height * 4);
        for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) c.data.set([...kolor, 255], (j * c.width + i) * 4);
      },
    });
    return c;
  },
};
const ile = (m) => m.join("").replace(/[.#d]/g, "").length; // ciemne oczy i otwory mają kolor obrysu, odczyt może je uznać za tło

for (const { nazwa, mapa } of gotowe) {
  assert(Styl.sprawdz(mapa).ok, `${nazwa}: ${Styl.sprawdz(mapa).bledy}`);
  for (const nr of Styl.STYLE.keys()) {
    // bez poświaty: piksel jest pełny albo pusty
    assert(Styl.rysuj(mapa, 1, nr).data.every((v, i) => i % 4 < 3 || v === 0 || v === 255), `${nazwa}, styl ${nr + 1}: półprzezroczyste piksele`);
    for (const skala of [1, 8]) {
      const m = wczytaj(Styl.rysuj(mapa, skala, nr));
      assert(Math.abs(ile(m) - ile(mapa)) <= ile(mapa) * 0.1, `${nazwa}, styl ${nr + 1} ×${skala}: ${ile(mapa)} px, po odczycie ${ile(m)}`);
    }
  }
}
assert.equal(wczytaj({ data: new Uint8ClampedArray(16 * 16 * 4), width: 16, height: 16 }), null);
console.log(`OK, ${gotowe.length} ikon`);
