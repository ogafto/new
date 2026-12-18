// Sprawdza silnik pixel ramek: node scripts/sprawdz-ramki.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";

const PixelRamka = createRequire(import.meta.url)("../src/lib/pixel/ramka.js");
// gotowe ramki ze strony i wzorce dla AI
const gotowe = ["../src/lib/pixel/ramki.json", "../src/app/api/ramka/wzorce.json"].flatMap((p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url))));

// śmieci zamiast projektu też mają dać ramkę, bo projekt pisze AI
const smieci = [
  {}, null, undefined, { materialy: "x", listwa: 3, ozdoby: {}, rysunki: [null, { mapa: [1, null] }] },
  { materialy: [{ kolor: "#000000" }, { kolor: "#ffffff" }, { kolor: "red" }], listwa: { pasy: Array(9).fill({ m: "z", px: 99, wzor: "?" }) }, ozdoby: PixelRamka.OZDOBY.map((typ) => ({ typ, poz: 999, rozmiar: -5, gdzie: "?" })), opaski: { typ: "klamra", ile: 1e9 }, naroznik: { typ: "medal", rozmiar: 1e9 } },
];
// każdy element z listy choć raz, w każdym miejscu
const elementy = [];
for (const typ of PixelRamka.OZDOBY) for (const gdzie of PixelRamka.BOKI) elementy.push({ nazwa: typ, ozdoby: [{ typ, gdzie, poz: 0, m: "a" }, { typ, gdzie, poz: 100, strona: "na" }, { typ, gdzie, poz: 50, strona: "wewn", rozmiar: 24 }] });
for (const typ of PixelRamka.NAROZNIKI) for (const szlif of PixelRamka.SZLIFY) elementy.push({ nazwa: `${typ} ${szlif}`, kamien: { szlif }, naroznik: { typ, dol: typ, rozmiar: 36 }, rysunki: [{ miejsca: [{ gdzie: "naroznik" }, { gdzie: "gora", poz: 40, strona: "zewn" }], mapa: Array(12).fill("aabbaabbaabb") }] });
for (const szlif of PixelRamka.SZLIFY) for (const oprawa of PixelRamka.OPRAWY) elementy.push({ nazwa: `${szlif} ${oprawa}`, kamien: { szlif, oprawa }, opaski: { typ: "klamra", ile: 6 }, srodek: [{ typ: "klejnot", gdzie: "gora" }, { typ: "medal", gdzie: "dol" }] });
for (const typ of PixelRamka.SRODKI) elementy.push({ nazwa: typ, srodek: PixelRamka.BOKI.map((gdzie) => ({ typ, gdzie, szer: 130 })) });
for (const typ of PixelRamka.PODKLADY) elementy.push({ nazwa: typ, podklad: { typ, wys: 10 } });
for (const typ of PixelRamka.PROGI) elementy.push({ nazwa: typ, prog: { typ, px: 7 } });
for (const korona of PixelRamka.KORONY) elementy.push({ nazwa: korona, naroznik: { typ: "okucie", korona, rozmiar: 32 } });
for (const typ of PixelRamka.OPASKI) elementy.push({ nazwa: typ, opaski: { typ, ile: 6 } });
for (const wzor of PixelRamka.WZORY) for (const relief of PixelRamka.RELIEFY) for (const px of [1, 5, 14]) elementy.push({ nazwa: wzor, listwa: { pasy: [{ m: "a", m2: "b", wzor, relief, px }] } });

let ile = 0;
for (const format of Object.keys(PixelRamka.FORMATY)) {
  for (const spec of [...gotowe, ...smieci, ...elementy]) {
    const { W, H, dane } = PixelRamka.piksel(spec, format);
    let pelne = 0;
    for (let i = 3; i < dane.length; i += 4) { assert.ok(dane[i] === 0 || dane[i] === 255, `${spec?.nazwa}: półprzezroczysty piksel`); pelne += dane[i] === 255; }
    assert.equal(dane[((H >> 1) * W + (W >> 1)) * 4 + 3], 0, `${spec?.nazwa}: środek ma być pusty`);
    assert.ok(pelne > 3000, `${spec?.nazwa}: ramka pusta`);
    ile++;
  }
}
for (const spec of gotowe) {
  const p = PixelRamka.popraw(spec);
  assert.deepEqual(PixelRamka.popraw(JSON.parse(JSON.stringify(p))), p, `${spec.nazwa}: ramka zapisana w bazie różni się od wygenerowanej`);
  for (const k of ["ozdoby", "srodek", "rysunki", "materialy"]) assert.equal(p[k].length, spec[k].length, `${spec.nazwa}: gubi ${k}`);
  assert.equal(p.naroznik.dol, spec.naroznik.dol, `${spec.nazwa}: zły dolny narożnik`);
  for (const [i, q] of p.rysunki.entries()) assert.equal(q.miejsca.length, spec.rysunki[i].miejsca.length, `${spec.nazwa}: rysunek gubi miejsce`);
  for (const k of ["podklad", "prog", "opaski", "naroznik"]) assert.equal(p[k]?.typ ?? "brak", spec[k].typ, `${spec.nazwa}: zły ${k}`);
  for (const [i, o] of p.ozdoby.entries()) assert.equal(o.typ, spec.ozdoby[i].typ, `${spec.nazwa}: zła ozdoba`);
}
// odpowiedź AI jako tekst: sam JSON, w bloku kodu albo ze wstępem daje tę samą ramkę, a urwana rzuca błąd
const json = JSON.stringify(gotowe[0]), wzor = PixelRamka.popraw(gotowe[0]);
for (const t of [json, "```json\n" + json + "\n```", "Oto ramka:\n" + json]) assert.deepEqual(PixelRamka.zTekstu(t), wzor);
for (const t of ["", "Nie mogę", json.slice(0, 900)]) assert.throws(() => PixelRamka.zTekstu(t), SyntaxError);
// kolor z opisu ma się pojawić na ramce bez zmian
for (const kolor of ["#ff0000", "#1f6bff", "#ffd700", "#8ee61a", "#ff69b4", "#800080", "#8f97a8", "#26262f"]) assert.equal(PixelRamka.rampa(kolor, "metal")[3], kolor, `${kolor}: zmieniony kolor`);
// animacje: 16 klatek, bez półprzezroczystych pikseli, prawie każda inna niż pierwsza (błysk przez chwilę jest poza ramką, a sztywna ramka w „ruch” ma tylko błysk); nieznany ruch to jedna klatka
for (const spec of gotowe) for (const ruch of PixelRamka.RUCHY) {
  const f = PixelRamka.film(spec, "embed", ruch), d = f.W * f.H * 4, inne = new Set();
  assert.equal(f.klatek, 16, `${spec.nazwa} ${ruch}: zła liczba klatek`);
  assert.equal(f.data.length, d * 16);
  for (let i = 3; i < f.data.length; i += 4) assert.ok(f.data[i] === 0 || f.data[i] === 255, `${spec.nazwa} ${ruch}: półprzezroczysty piksel`);
  for (let k = 1; k < 16; k++) if (!Buffer.from(f.data.buffer, k * d, d).equals(Buffer.from(f.data.buffer, 0, d))) inne.add(k);
  assert.ok(inne.size >= (["blysk", "ruch"].includes(ruch) ? 8 : 15), `${spec.nazwa} ${ruch}: animacja stoi`);
}
assert.equal(PixelRamka.film(gotowe[0], "embed", "?").klatek, 1);
assert.deepEqual(PixelRamka.film(gotowe[0], "kwadrat", null).data, PixelRamka.piksel(gotowe[0], "kwadrat").dane);
// poprawka: AI odsyła tylko zmienione pola, reszta i układ desek zostają ze starej ramki
const stara = PixelRamka.popraw(gotowe[1]), poprawiona = PixelRamka.zTekstu(JSON.stringify({ nazwa: "Inna nazwa", materialy: [{ id: "a", kolor: "#ffd700", rodzaj: "metal" }] }), stara);
assert.equal(poprawiona.ziarno, stara.ziarno);
assert.deepEqual(poprawiona.materialy.map((m) => m.kolor), ["#ffd700", ...stara.materialy.slice(1).map((m) => m.kolor)]);
assert.deepEqual({ ...poprawiona, nazwa: stara.nazwa, materialy: stara.materialy }, stara);
console.log(`OK, ${ile} ramek`);
