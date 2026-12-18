// Sprawdza silnik modeli 3D i zip z paczką: node scripts/sprawdz-modele.mjs [projekt.json …]
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { bbmodel, bbmodelRuchomy } from "../src/lib/bbmodel.ts";
import { plikiPluginow } from "../src/lib/pluginy.ts";
import { zip } from "../src/lib/zip.ts";

const PixelModel = createRequire(import.meta.url)("../src/lib/pixel/model.js");
const gotowe = ["modele", "skrzynki"].flatMap((n) => JSON.parse(fs.readFileSync(new URL(`../src/lib/pixel/${n}.json`, import.meta.url))));
for (const p of process.argv.slice(2)) gotowe.push(JSON.parse(fs.readFileSync(p)));

// wszystko, czego wymaga gra: zakres, kąty, tekstura, ustawienia trzymania
function wGrze(spec, nazwa, m = PixelModel.zbuduj(spec)) {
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
  for (const [n, q] of Object.entries(g.mat)) assert.equal(s.mat[n].ruch, q.ruch, `${g.nazwa}: gubi ruch`);

  // animacja rusza tylko kolorami: bryła zostaje ta sama, a kolejne klatki różnią się od siebie
  const ksztalt = (q) => q.elements.map((e) => [e.from, e.to, Object.keys(e.faces)]);
  for (const ruch of PixelModel.ruszaSie(s) ? ["projekt", "blysk"] : ["blysk"]) {
    const a = wGrze(s, `${g.nazwa}, ${ruch}`, PixelModel.zbuduj(s, ruch)), kl = a.S * a.S * 4;
    assert.deepEqual(ksztalt(a), ksztalt(m));
    assert.ok(a.klatek === 16 && a.px.length === kl * 16, `${g.nazwa}: zła liczba klatek`);
    const klatki = Array.from({ length: 16 }, (_, i) => Buffer.from(a.px.slice(i * kl, (i + 1) * kl)));
    assert.ok(klatki.some((k) => !k.equals(klatki[0])), `${g.nazwa}, ${ruch}: nic się nie rusza`);
    for (const k of klatki) for (let i = 3; i < kl; i += 4) assert.equal(k[i], klatki[0][i], `${g.nazwa}, ${ruch}: klatka ma inny układ`);
  }
  if (s.typ === "skrzynka") {
    const otwarta = PixelModel.otworz(m, s);
    assert.ok(m.elements.some((e) => e.wieko) && m.elements.some((e) => !e.wieko), `${g.nazwa}: brak wieka albo dołu`);
    wGrze(s, `${g.nazwa}, otwarta`, otwarta);
    assert.deepEqual(otwarta.elements.filter((e) => !e.wieko), m.elements.filter((e) => !e.wieko), `${g.nazwa}: otwieranie rusza dołem`);
    const wys = (q) => Math.max(...q.filter((e) => e.wieko).map((e) => e.to[1] - (e.rotation?.angle === -45 ? (e.to[2] - e.rotation.origin[2]) * -Math.SQRT1_2 : 0)));
    assert.ok(wys(otwarta.elements) > wys(m.elements), `${g.nazwa}: wieko nie idzie do góry`);
    for (const q of [m, otwarta]) { // pół obrotu dwa razy to ten sam model
      const raz = PixelModel.odwroc(q.elements);
      wGrze(s, `${g.nazwa}, do pluginu`, { ...q, elements: raz });
      assert.deepEqual(PixelModel.odwroc(raz), q.elements);
    }
    const r = JSON.parse(bbmodelRuchomy(s.nazwa, "x", PixelModel.odwroc(m.elements), [s.zawias[0], 16 - s.zawias[1]], s.anim?.czesci.filter((c) => c.c === "wieko") ?? [], s.anim?.czas ?? 0, Buffer.from("png"), m.S));
    assert.deepEqual(r.outliner.map((k) => k.name), ["model", "wieko"]);
    assert.deepEqual(r.outliner.flatMap((k) => k.children).sort(), r.elements.map((e) => e.uuid).sort());
    assert.equal(r.outliner[1].children.length, m.elements.filter((e) => e.wieko).length);
    for (const a of r.animations) assert.deepEqual(Object.keys(a.animators), [r.outliner[1].uuid]);
    assert.deepEqual(r.animations.map((a) => a.name), ["idle", "open", "close"]);
  }
  // ruch części: każda klatka to ten sam model z poruszonymi częściami, który gra wczyta; co najmniej jedna klatka różni się od spoczynku
  const a = PixelModel.animuj(m, s);
  assert.equal(!!a, !!s.anim, `${g.nazwa}: ruch części ${s.anim ? "nie działa" : "bez projektu"}`);
  if (a) {
    assert.ok([5, 10, 12, 15, 20, 24, 25, 30, 40].includes(a.klatki.length) && a.fps === 10, `${g.nazwa}: zła liczba klatek ruchu`);
    for (const [i, k] of a.klatki.entries()) {
      assert.equal(k.length, m.elements.length);
      wGrze(s, `${g.nazwa}, klatka ${i}`, { ...m, elements: k.filter(Boolean) });
    }
    assert.ok(a.klatki.some((k) => JSON.stringify(k) !== JSON.stringify(m.elements)), `${g.nazwa}: części stoją w miejscu`);
    // ModelEngine: kość na część, idle z ruchu, kostki rozdane bez powtórek
    const czesci = s.anim.czesci, r = JSON.parse(bbmodelRuchomy(s.nazwa, "x", PixelModel.odwroc(m.elements), s.zawias ? [s.zawias[0], 16 - s.zawias[1]] : null, czesci, s.anim.czas, Buffer.from("png"), m.S));
    assert.deepEqual(r.outliner.flatMap((k) => k.children).sort(), r.elements.map((e) => e.uuid).sort());
    const idle = r.animations.find((q) => q.name === "idle");
    assert.equal(idle.length, s.anim.czas);
    assert.equal(Object.keys(idle.animators).length, czesci.length);
    for (const [u, w] of Object.entries(idle.animators)) {
      assert.ok(r.outliner.some((k) => k.uuid === u && k.children.length), `${g.nazwa}: kość ruchu bez kostek`);
      assert.ok(w.keyframes.every((k) => k.time >= 0 && k.time <= s.anim.czas && Object.values(k.data_points[0]).every((v) => Number.isFinite(+v))), `${g.nazwa}: zła klatka ModelEngine`);
    }
  }
}

// ruch części z odpowiedzi AI: przycięty do zakresów, bez części bez nazwy i bez części z jedną klatką
const ruch = PixelModel.popraw({ typ: "obiekt", klocki: [{ c: [8, 8, 8], s: [2, 2, 2], czesc: "glowa" }, { c: [8, 2, 8], s: [4, 2, 4], czesc: "zle imię!" }], anim: { czas: 99, czesci: [{ c: "glowa", os: "q", punkt: [1e9, 8, 8], klatki: [[2, 999, [99, 0, 0]], [0, -30], "x"] }, { c: 5, klatki: [[0, 0], [1, 1]] }, { c: "sama", klatki: [[0, 10]] }] } });
assert.deepEqual(ruch.anim, { czas: 4, czesci: [{ c: "glowa", os: "y", punkt: [32, 8, 8], klatki: [[0, -30, [0, 0, 0]], [1, 90, [16, 0, 0]]] }] });
assert.deepEqual(ruch.klocki.map((k) => k.czesc), ["glowa", undefined]);
assert.equal(PixelModel.popraw({ anim: { czesci: [] } }).anim, undefined);
const ruchModel = PixelModel.zbuduj(ruch), klatkiRuchu = PixelModel.animuj(ruchModel, ruch);
assert.equal(klatkiRuchu.klatki.length, 40);
for (const k of klatkiRuchu.klatki) for (const e of k.filter(Boolean)) if (e.rotation) assert.ok([-45, -22.5, 0, 22.5, 45].includes(e.rotation.angle), `zły kąt ruchu ${e.rotation.angle}`);
assert.equal(PixelModel.animuj(ruchModel, { ...ruch, anim: { czas: 1, czesci: [{ ...ruch.anim.czesci[0], c: "nie_ma" }] } }), null);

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
for (const jako of ["diamond_sword", "bow", "waxed_copper_trapdoor"]) {
  const bryla = { gui_light: "front", elements: [], display: {} }, skrzynka = jako.endsWith("trapdoor"), material = skrzynka ? "PAPER" : jako.toUpperCase();
  const p = plikiPluginow("afto_x_1a2b", 'Miecz "Żar": #1', jako, bryla, skrzynka ? { ".png": losowe, ".png.mcmeta": "{}" } : { ".png": losowe }, skrzynka ? bryla : undefined, jako === "bow");
  assert.equal(p["CZYTAJ.txt"]?.includes("ModelEngine") ?? Object.entries(p).some(([n, t]) => n.endsWith(".txt") && String(t).includes("ModelEngine")), skrzynka || jako === "bow", "opis ModelEngine tylko przy ruchu");
  assert.equal(Object.keys(p).filter((n) => n.endsWith(".png.mcmeta")).length, skrzynka ? 3 : 0); // opis animacji leży przy każdej teksturze
  assert.equal(Object.values(p).some((t) => String(t).includes("undefined")), false);
  const sciezka = { ItemsAdder: (r, w) => `ItemsAdder/contents/afto_x_1a2b/resourcepack/assets/afto_x_1a2b/${r}/${w.replace("afto_x_1a2b:", "")}`, Oraxen: (r, w) => `Oraxen/pack/${r}/${w}`, Nexo: (r, w) => `Nexo/pack/external_packs/afto_x_1a2b/assets/${w.replace(":", `/${r}/`)}` };
  for (const [plugin, gdzie] of Object.entries(sciezka)) {
    const yml = Object.entries(p).filter(([n]) => n.startsWith(`${plugin}/`) && n.endsWith(".yml")).map(([, t]) => t);
    assert.equal(yml.length, 1);
    assert.ok(yml[0].includes(`material: ${material}\n`) && yml[0].includes('"Miecz \\"Żar\\": #1"'), plugin);
    assert.equal(/furniture:/.test(yml[0]), skrzynka, `${plugin}: skrzynka ma być meblem, broń nie`);
    for (const [, w] of yml[0].matchAll(/\smodel(?:_path)?: (\S+)/g)) {
      const m = p[`${gdzie("models", w)}.json`];
      assert.ok(m, `${plugin}: brak modelu ${w}`);
      for (const t of Object.values(JSON.parse(m).textures)) assert.ok(p[`${gdzie("textures", t)}.png`], `${plugin}: brak tekstury ${t}`);
    }
  }
  assert.equal(Object.keys(p).filter((n) => /_[012]\.json$/.test(n)).length, jako === "bow" ? 3 : 0);
}

console.log(`OK, ${gotowe.length} modeli, największy projekt ${Math.round(ms)} ms`);
