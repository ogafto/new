// Sprawdza silnik modeli 3D i zip z paczką: node scripts/sprawdz-modele.mjs [projekt.json …]
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { bbmodel } from "../src/lib/bbmodel.ts";
import { plikiPluginow } from "../src/lib/pluginy.ts";
import { zip } from "../src/lib/zip.ts";

const PixelModel = createRequire(import.meta.url)("../src/lib/pixel/model.js");
const gotowe = JSON.parse(fs.readFileSync(new URL("../src/lib/pixel/modele.json", import.meta.url)));
for (const p of process.argv.slice(2)) gotowe.push(JSON.parse(fs.readFileSync(p)));

// wszystko, czego wymaga gra: zakres, kąty, tekstura, ustawienia trzymania
function wGrze(spec, nazwa) {
  const m = PixelModel.zbuduj(spec);
  assert.ok(m.elements.length, `${nazwa}: pusty model`);
  for (const e of m.elements) {
    assert.ok([...e.from, ...e.to].every((v) => Number.isFinite(v) && v >= -16 && v <= 32), `${nazwa}: poza zakresem gry`);
    assert.ok(e.from.every((v, i) => v < e.to[i]), `${nazwa}: klocek bez grubości`);
    if (e.rotation) assert.ok([-45, -22.5, 22.5, 45].includes(e.rotation.angle) && "xyz".includes(e.rotation.axis) && e.rotation.origin.every(Number.isFinite), `${nazwa}: zły obrót`);
    for (const f of Object.values(e.faces)) assert.ok(f.texture === "#0" && f.uv.every((v) => v >= 0 && v <= 16), `${nazwa}: tekstura poza obrazkiem`);
  }
  for (const [k, d] of Object.entries(PixelModel.trzymanie(m, spec))) assert.ok([...d.rotation, ...d.translation, ...d.scale].every(Number.isFinite) && d.translation.every((v) => Math.abs(v) <= 80) && d.scale.every((v) => v > 0 && v <= 4), `${nazwa}: złe ustawienie ${k}`);
  return m;
}

for (const g of gotowe) {
  const s = PixelModel.popraw(g);
  wGrze(s, g.nazwa);
  assert.deepEqual(PixelModel.popraw(JSON.parse(JSON.stringify(s))), s, `${g.nazwa}: model zapisany w bazie różni się od wygenerowanego`);
  // projekt do Blockbencha: te same klocki, ścianki w całych pikselach tekstury
  const m = PixelModel.zbuduj(s), b = JSON.parse(bbmodel(s.nazwa, "x", m.elements, PixelModel.trzymanie(m, s), Buffer.from("png"), m.S));
  assert.ok(b.elements.length === m.elements.length && b.outliner.every((u, i) => u === b.elements[i].uuid) && b.resolution.width === m.S, `${g.nazwa}: zły bbmodel`);
  const { namespace, folder, name } = b.textures[0];
  assert.equal(`${namespace}:${folder}/${name}`, "x:item/x.png"); // ta sama ścieżka co w paczce, inaczej model po edycji traci teksturę
  b.elements.forEach((e, i) => {
    const o = m.elements[i].rotation;
    assert.equal(e.rotation["xyz".indexOf(o?.axis ?? "x")], o?.angle ?? 0);
    for (const [f, w] of Object.entries(e.faces)) assert.ok(m.elements[i].faces[f] ? w.texture === 0 && w.uv.every((v) => Number.isInteger(v) && v <= m.S) : w.texture === null, `${g.nazwa}: zła ścianka w bbmodel`);
  });
  assert.equal(s.plyty.length, g.plyty.length, `${g.nazwa}: gubi płytę`);
  assert.equal(s.typ, g.typ);
  assert.deepEqual(Object.keys(s.mat), Object.keys(g.mat), `${g.nazwa}: gubi materiał`);
}

// śmieci zamiast projektu mogą dać błąd „pusty model”, ale nic innego, bo projekt pisze AI
const smieci = [null, undefined, {}, [], "x", { mat: "x", plyty: 3, klocki: {} }];
for (const s of smieci) assert.throws(() => PixelModel.zbuduj(PixelModel.popraw(s)), /pusty model/, JSON.stringify(s));
// nazwy z wnętrza JavaScriptu zamiast materiałów
wGrze(PixelModel.popraw({ mat: { ["__proto__"]: { r: ["#ffffff"] }, constructor: { r: ["#ff0000"], plamy: { m: "toString" } } }, klocki: [{ c: [8, 8, 8], s: [1, 2, 3], m: "toString", k: { a: ["hasOwnProperty"] }, tex: { south: ["a"] } }] }), "nazwy");

// skrajne wartości i każdy wzór, rodzaj i pole choć raz
const mat = Object.fromEntries(PixelModel.WZORY.map((w, i) => [w, { r: ["#101010", "#ff00ff"], w, sila: 99, plamy: { m: PixelModel.WZORY[(i + 1) % PixelModel.WZORY.length], ile: 9, skala: -1 } }]));
const kreska = (m, i) => ({ linia: [[i * 3 - 16, -99, 0], [i * 3 - 14, 8, 99], [i * 3 - 12, 99, 1]], m, g: 99, lustro: true });
for (const typ of Object.keys(PixelModel.TYPY)) {
  const s = PixelModel.popraw({
    typ, mat, chwyt: [1e9, -1e9],
    plyty: [
      { warstwy: PixelModel.WZORY.map(kreska) },
      { srodek: 999, dx: -99, os: "x", obr: ["y", 33, [0, 0, 0]], warstwy: [{ kolo: [8, 8, 9], otwory: [[8, 8, 3], [[6, 6], [7, 6], [7, 7]]], m: "szklo", g: [1, 2, 3] }, { mapa: ["ab", "a"], miejsca: [[1, 2], [8, 8]], k: { a: ["lina", 99, 99], b: "kosc", c: [null] }, odbij: true }] },
    ],
    klocki: [{ c: [[-16, -16, -16], [32, 32, 32], [8, 8, 8]], s: [99, 1, 0], m: "?", lustro: "xz", obr: ["z", -999], tex: { boki: ["ab", "a"], north: ["b"] }, k: { a: ["metal"], b: ["drewno", 2] } }],
  });
  assert.equal(s.typ, typ);
  wGrze(s, `skrajny ${typ}`);
}
// lustro: klocek z prawej i z przodu ma bliźniaka z lewej i z tyłu, obróconego w drugą stronę
const l = PixelModel.popraw({ klocki: [{ c: [12, 4, 10], s: [1, 2, 1], lustro: "x", obr: ["z", 22.5] }, { c: [12, 4, 10], s: [1, 2, 1], lustro: "z", obr: ["z", 22.5] }] }).klocki;
assert.deepEqual(l.map((b) => [b.c, b.obr[1]]), [[[12, 4, 10], 22.5], [[4, 4, 10], -22.5], [[12, 4, 10], 22.5], [[12, 4, 6], 22.5]]);

// największy projekt, jaki przepuści popraw, nie może zająć serwera na długo
const duzy = PixelModel.popraw({ mat, plyty: Array(12).fill({ warstwy: Array(60).fill({ ksztalt: Array.from({ length: 60 }, (_, i) => [8 + (i % 2 ? 24 : 12) * Math.cos(i / 9.55), 8 + (i % 2 ? 24 : 12) * Math.sin(i / 9.55)]), gladko: true, lustro: true, m: "futro", g: [1, 2, 3] }) }), klocki: Array(160).fill({ c: Array(24).fill([8, 8, 8]), s: [3, 3, 3], lustro: "xz" }) });
const t0 = performance.now(); try { PixelModel.zbuduj(duzy); } catch (e) { assert.match(e.message, /nie mieści/); }
const ms = performance.now() - t0; assert.ok(ms < 6000, `największy projekt liczy się ${Math.round(ms)} ms`);

// odpowiedź AI jako tekst: sam JSON, w bloku kodu albo ze wstępem
for (const t of ['{"a":1}', '```json\n{"a":1}\n```', 'Oto model: {"a":1}']) assert.deepEqual(PixelModel.json(t), { a: 1 });
for (const t of ["", "Nie mogę", '{"a":']) assert.throws(() => PixelModel.json(t), SyntaxError);

// zip czyta się zwykłym programem, a w środku są te same bajty
const kat = fs.mkdtempSync(path.join(os.tmpdir(), "afto-zip-")), z = path.join(kat, "p.zip"), losowe = Buffer.from(Array.from({ length: 5000 }, (_, i) => (i * 7919) % 256));
fs.writeFileSync(z, zip({ "pack.mcmeta": '{"ż":1}', "assets/a/b.png": losowe }));
execFileSync("unzip", ["-tq", z]);
assert.ok(execFileSync("unzip", ["-p", z, "assets/a/b.png"]).equals(losowe));
fs.rmSync(kat, { recursive: true });

// pliki do pluginów: każdy config wskazuje model, a model teksturę, która naprawdę jest w zipie tego pluginu
for (const jako of ["diamond_sword", "bow"]) {
  const p = plikiPluginow("afto_x_1a2b", 'Miecz "Żar": #1', jako, { gui_light: "front", elements: [], display: {} }, losowe);
  const sciezka = { ItemsAdder: (r, w) => `ItemsAdder/contents/afto_x_1a2b/resourcepack/assets/afto_x_1a2b/${r}/${w.replace("afto_x_1a2b:", "")}`, Oraxen: (r, w) => `Oraxen/pack/${r}/${w}`, Nexo: (r, w) => `Nexo/pack/external_packs/afto_x_1a2b/assets/${w.replace(":", `/${r}/`)}` };
  for (const [plugin, gdzie] of Object.entries(sciezka)) {
    const yml = Object.entries(p).filter(([n]) => n.startsWith(`${plugin}/`) && n.endsWith(".yml")).map(([, t]) => t);
    assert.equal(yml.length, 1);
    assert.ok(yml[0].includes(`material: ${jako.toUpperCase()}\n`) && yml[0].includes('"Miecz \\"Żar\\": #1"'), plugin);
    for (const [, w] of yml[0].matchAll(/\smodel(?:_path)?: (\S+)/g)) {
      const m = p[`${gdzie("models", w)}.json`];
      assert.ok(m, `${plugin}: brak modelu ${w}`);
      for (const t of Object.values(JSON.parse(m).textures)) assert.ok(p[`${gdzie("textures", t)}.png`], `${plugin}: brak tekstury ${t}`);
    }
  }
  assert.equal(Object.keys(p).filter((n) => /_[012]\.json$/.test(n)).length, jako === "bow" ? 3 : 0);
}

console.log(`OK, ${gotowe.length} modeli, największy projekt ${Math.round(ms)} ms`);
