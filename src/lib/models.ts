import sharp from "sharp";
import { id } from "./auth/crypto";
import { bbmodel, bbmodelRuchomy, type Czesc, type Klocek } from "./bbmodel";
import { all, one, run } from "./db";
import { showCode } from "./icon-keys";
import modele from "./pixel/modele.json";
import PixelModel from "./pixel/model.js";
import { png } from "./pixel/obraz";
import skrzynki from "./pixel/skrzynki.json";
import { plikiPluginow } from "./pluginy";
import { zip } from "./zip";

/*
 * Modele 3D do Minecrafta: projekt modelu i silnik zostają na serwerze. Strona zna id, nazwę i gotową bryłę z teksturą.
 * id gotowego modelu to jego numer na liście GOTOWE, wygenerowanego: losowe id z tabeli models.
 */

export type Spec = ReturnType<typeof PixelModel.popraw>;
export type Projekt = Record<string, unknown>; // odpowiedź AI, taka jak przyszła: krótsza niż Spec, więc taniej odesłać ją do poprawki
type Typ = keyof typeof PixelModel.TYPY;

// Wzory dla AI: przykłady z repo i modele, które admin zaznaczył w panelu jako wzór. Na stronie widać cztery modele broni i skrzynki.
const STALE: Projekt[] = [...modele, ...skrzynki];
const WZOROW = 6; // tyle zaznaczonych modeli naraz, najnowsze; każdy to kilka tysięcy znaków w poleceniu
export async function przyklady() {
  const zaznaczone = await all<{ id: string; spec: string }>("SELECT id, spec FROM models WHERE wzor = 1 ORDER BY created_at DESC LIMIT ?", [WZOROW]);
  return { klucz: zaznaczone.map((r) => r.id).join(), lista: [...STALE, ...zaznaczone.map((r) => JSON.parse(r.spec) as Projekt)] };
}
export const PRZYKLAD = skrzynki[0]; // test bez płatnego API zwraca ten model
const GOTOWE = [...modele.slice(0, 4), ...skrzynki].map((m) => PixelModel.popraw(m));
const dlaStrony = (model: string, s: Spec) => ({ id: model, nazwa: s.nazwa });
export const gotoweModele = () => GOTOWE.map((s, i) => dlaStrony(String(i), s));

export async function zapiszModel(projekt: Projekt, owner: string, opis: string) {
  const nowy = id();
  await run("INSERT INTO models (id, owner, opis, spec, created_at) VALUES (?, ?, ?, ?, ?)", [nowy, owner, opis, JSON.stringify(projekt), Date.now()]);
  return dlaStrony(nowy, PixelModel.popraw(projekt));
}

// wzór dla AI: model wejdzie do przykładów przy każdym następnym generowaniu
export const ustawWzor = (model: string, on: boolean) => run("UPDATE models SET wzor = ? WHERE id = ?", [on ? 1 : 0, model]);

export const mojeModele = (owner: string) =>
  all<{ id: string; nazwa: string }>("SELECT id, substr(json_extract(spec, '$.nazwa'), 1, 40) AS nazwa FROM models WHERE owner = ? ORDER BY created_at DESC LIMIT 60", [owner]).then((t) => t.map((r) => ({ id: r.id, nazwa: r.nazwa })));
// co już wymyśliła AI dla wszystkich osób: następny model ma być o czym innym
export const pomysly = async () =>
  (await all<{ p: string }>("SELECT json_extract(spec, '$.nazwa') || ': ' || substr(json_extract(spec, '$.pomysl'), 1, 110) AS p FROM models WHERE opis NOT LIKE ? ORDER BY created_at DESC LIMIT 24", [`${POPRAWIONY}%`])).map((r) => r.p);
export const POPRAWIONY = "Poprawka: "; // tak zaczyna się opis modelu zrobionego z innego modelu
// model do poprawienia: tylko własny, admin poprawia każdy
export async function doPoprawki(model: string, owner: string): Promise<Projekt | null> {
  const r = await one<{ spec: string; owner: string }>("SELECT spec, owner FROM models WHERE id = ?", [model]);
  return r && (owner === "admin" || r.owner === owner) ? JSON.parse(r.spec) : null;
}

// wszystkie wygenerowane modele do panelu: co ktoś wpisał, co dostał i na jakim kodzie
// shortcut: cała lista idzie na stronę, przy kilku tysiącach modeli dodaj stronicowanie w zapytaniu
export async function panelModele() {
  const rows = await all<{ id: string; opis: string | null; nazwa: string; code: string | null; note: string | null; wzor: number | null; created_at: number }>(
    "SELECT m.id, m.opis, json_extract(m.spec, '$.nazwa') AS nazwa, k.code, k.note, m.wzor, m.created_at FROM models m LEFT JOIN icon_keys k ON k.id = m.owner ORDER BY m.created_at DESC",
  );
  return rows.map((r) => ({ id: r.id, nazwa: r.nazwa, opis: r.opis, kto: r.code ? r.note || showCode(r.code) : "Ty", wzor: r.wzor === 1, at: Number(r.created_at) }));
}

async function projekt(model: string): Promise<Spec | null> {
  if (GOTOWE[Number(model)]) return GOTOWE[Number(model)];
  const r = await one<{ spec: string }>("SELECT spec FROM models WHERE id = ?", [model]);
  return r && PixelModel.popraw(JSON.parse(r.spec));
}


// klatki animacji leżą jedna pod drugą
const tekstura = (m: { px: Uint8ClampedArray; S: number; klatek: number }) => png(m.px, m.S, m.S * m.klatek);

// Animacja: „projekt” to ruch części modelu i materiałów, który wymyśliła AI, „blysk” to światło biegnące po każdym modelu.
const ruszaSie = (s: Spec) => PixelModel.ruszaSie(s) || !!s.anim;
const ruchy = (s: Spec) => [...(ruszaSie(s) ? ["projekt"] : []), "blysk", "brak"];
const wybranyRuch = (s: Spec, ruch: string | null) => (ruch && ruchy(s).includes(ruch) ? ruch : ruszaSie(s) ? "projekt" : "brak");
type Zbudowany = ReturnType<typeof PixelModel.zbuduj>;
const bezCzesci = (el: Klocek[]) => el.map((e) => ({ ...e, czesc: undefined })); // nazwy części zna tylko serwer; undefined znika w JSON
// klatki ruchu części, gdy wybrano ruch z projektu
const klatkiRuchu = (m: Zbudowany, s: Spec, ruch: string) => (ruch === "projekt" ? PixelModel.animuj(m, s) : null);

// przedmiot do podmiany: z listy albo dowolny, który osoba wpisze (skrzynka musi być klapą, bo tylko klapa sama się otwiera)
const dozwolony = (s: Spec, jako: string) => PixelModel.TYPY[s.typ as Typ].jako.includes(jako) || (s.typ === "skrzynka" ? /^[a-z_]{1,40}_trapdoor$/ : /^[a-z0-9_]{2,48}$/).test(jako);

// bryła do podglądu na stronie
export async function modelDlaStrony(model: string, ruch: string | null) {
  const s = await projekt(model);
  if (!s) return null;
  const wybrany = wybranyRuch(s, ruch), m = PixelModel.zbuduj(s, wybrany), a = klatkiRuchu(m, s, wybrany);
  // ruch części: w każdej klatce tylko klocki, które się ruszają: [numer, from, to, rotation albo 0]; 0 zamiast całości = klocka w tej klatce nie ma
  const ruchome = a ? m.elements.flatMap((e, i) => (a.klatki.some((k) => JSON.stringify(k[i]) !== JSON.stringify(e)) ? [i] : [])) : [];
  return {
    ...dlaStrony(model, s),
    ruch: wybrany,
    ruchy: ruchy(s),
    klatek: m.klatek,
    zawias: s.zawias,
    jako: GOTOWE[Number(model)] ? [] : PixelModel.TYPY[s.typ as Typ].jako, // podpowiedzi do wyboru; gotowe modele są tylko na pokaz, bez pobierania
    elements: bezCzesci(m.elements),
    ...(a && { czesci: { fps: a.fps, klatki: a.klatki.map((k) => ruchome.map((i) => (k[i] ? [i, k[i].from, k[i].to, k[i].rotation ?? 0] : [i, 0]))) } }),
    png: `data:image/png;base64,${(await tekstura(m)).toString("base64")}`,
  };
}

const widok = (m: ReturnType<typeof PixelModel.zbuduj>, obrot: number[], w: number, h: number) =>
  sharp(PixelModel.obraz(m, obrot, w * 2, h * 2), { raw: { width: w * 2, height: h * 2, channels: 4 } }).resize(w, h).png().toBuffer();

const naZiemi = (s: Spec) => s.typ === "skrzynka" || s.typ === "obiekt";
const katMiniatury = (s: Spec) => (naZiemi(s) ? [18, -32, 0] : [14, 32, -38]);
export async function miniatura(model: string) {
  const s = await projekt(model);
  return s && widok(PixelModel.zbuduj(s), katMiniatury(s), 200, 200);
}

async function arkusz(kafle: Promise<Buffer>[], kolumn: number, w: number, h: number) {
  const obrazy = await Promise.all(kafle);
  return sharp({ create: { width: kolumn * w, height: Math.ceil(obrazy.length / kolumn) * h, channels: 3, background: "#5b5d6b" } })
    .composite(obrazy.map((input, i) => ({ input, left: (i % kolumn) * w, top: Math.floor(i / kolumn) * h })))
    .png()
    .toBuffer();
}
// to, co AI dostaje do obejrzenia: przykłady (z przodu, z ukosa, z tyłu) i jego własny model (jeszcze z boku); skrzynka z przodu, z tyłu i dwa razy otwarta;
// model z ruchem części na końcu jeszcze w środku ruchu, z ukosa
const WIDOKI = [[4, 0, 0], [14, 38, 0], [14, -145, 0], [6, 90, 0]], NA_ZIEMI = [[16, -32, 0], [18, 148, 0], [26, -28, 0], [20, -62, 0]];
function widoki(s: Spec, ile: number, w: number, h: number) {
  const m = PixelModel.zbuduj(s), a = PixelModel.animuj(m, s), wRuchu = a && { ...m, elements: a.klatki[Math.floor(a.klatki.length / 2)].filter((e) => !!e) };
  const kafle = !naZiemi(s) ? WIDOKI.slice(0, ile).map((o) => widok(m, o, w, h)) : s.typ === "obiekt" ? NA_ZIEMI.slice(0, ile).map((o) => widok(m, o, w, h)) : NA_ZIEMI.slice(0, ile).map((o, i) => widok(i < 2 ? m : PixelModel.otworz(m, s, 75), o, w, h));
  return wRuchu ? [...kafle, widok(wRuchu, naZiemi(s) ? NA_ZIEMI[0] : WIDOKI[1], w, h)] : kafle;
}
let arkuszPrzykladow: { klucz: string; obraz: Promise<Buffer> } | null = null;
export const obrazPrzykladow = ({ klucz, lista }: Awaited<ReturnType<typeof przyklady>>) => {
  if (arkuszPrzykladow?.klucz !== klucz) arkuszPrzykladow = { klucz, obraz: arkusz(lista.flatMap((p) => widoki(PixelModel.popraw(p), 3, 220, 260)), 6, 220, 260) };
  return arkuszPrzykladow.obraz;
};
export const obrazModelu = (s: Spec) => { const h = naZiemi(s) ? 300 : 420, w = naZiemi(s) ? 320 : 280; return arkusz(widoki(s, 4, w, h), s.anim ? 5 : 4, w, h); };

// Jeden zip ze wszystkim: paczka zasobów do gry (też zip), pliki do pluginów, projekt do Blockbencha i tekstura.
// Paczka zasobów od razu podmienia wybrany przedmiot, a komendy mogą użyć modelu jako afto:<nazwa>.
// Skrzynka podmienia klapę: to blok, który otwiera się od kliknięcia, więc bez żadnego pluginu otwiera się i wieko.
const OD = 46, DO = 9999; // 46 = 1.21.4; stare i nowe pola muszą się zgadzać, inaczej gra odrzuca paczkę
const CALA = { rotation: [0, 0, 0], translation: [0, 0, 0], scale: [1, 1, 1] };
const KLATKA = 2; // tyle 1/20 sekundy trwa klatka, tyle samo co w podglądzie na stronie
export async function paczka(model: string, jako: string, ruch: string | null) {
  const s = await projekt(model);
  if (!s || GOTOWE[Number(model)] || !dozwolony(s, jako)) return null;
  const skrzynka = s.typ === "skrzynka", typ = skrzynka ? "block" : "item", wybrany = wybranyRuch(s, ruch);
  const m = PixelModel.zbuduj(s, wybrany), json = (v: unknown) => JSON.stringify(v), display = PixelModel.trzymanie(m, s), a = klatkiRuchu(m, s, wybrany);
  const obrazki: Record<string, Buffer | string> = { ".png": await tekstura(m), ...(m.klatek > 1 && { ".png.mcmeta": json({ animation: { frametime: KLATKA } }) }) };
  const bryla = (elements: Klocek[], d: object = display) => ({ gui_light: naZiemi(s) ? "side" : "front", ...(naZiemi(s) && { ambientocclusion: false }), elements: elements.map((e) => ({ ...e, wieko: undefined, czesc: undefined })), display: d });
  const zamknieta = bryla(m.elements), otwarta = skrzynka ? PixelModel.otworz(m, s).elements : null;
  const nazwa = s.nazwa.toLowerCase().replace(/ł/g, "l").normalize("NFD").replace(/[^a-z0-9 ]/g, "").trim().slice(0, 24).trim().replace(/ +/g, "_") || "model"; // krócej, bo Windows nie rozpakuje ścieżki ponad 260 znaków
  const plik = `${nazwa}_${model.slice(0, 4)}`; // dwa modele o tej samej nazwie nie nadpiszą się po złączeniu paczek
  const ns = `afto_${plik}`; // wszędzie ta sama nazwa, więc model poprawiony w Blockbenchu pasuje do paczki i do pluginów
  const textures = { 0: `${ns}:${typ}/${ns}`, particle: `${ns}:${typ}/${ns}` }, jeden = (n: string) => ({ type: "minecraft:model", model: `${ns}:${typ}/${n}` });
  // ruch części: każda klatka to osobny model, a przedmiot wybiera klatkę po zegarze: sekundy i dziesiąte części (ssS, 600 wartości na minutę)
  const klatki = a ? a.klatki.map((k) => json({ ...bryla(k.filter((e): e is Klocek => !!e)), textures })) : [];
  const rozne = [...new Set(klatki)]; // te same klatki to jeden plik
  const wskaz = json({
    model: a
      ? { type: "minecraft:select", property: "minecraft:local_time", pattern: "ssS", cases: rozne.map((k, j) => ({ when: Array.from({ length: 600 }, (_, v) => v).filter((v) => klatki[v % klatki.length] === k).map((v) => String(v).padStart(3, "0")), model: jeden(`${ns}_k${j}`) })), fallback: jeden(ns) }
      : jeden(ns),
  });
  const doGry: Record<string, Buffer | string> = {
    "pack.mcmeta": json({ pack: { description: `${s.nazwa} - afto.works`, pack_format: OD, supported_formats: [OD, DO], min_format: OD, max_format: DO } }),
    "pack.png": await widok(m, katMiniatury(s), 128, 128),
    ...Object.fromEntries(Object.entries(obrazki).map(([r, d]) => [`assets/${ns}/textures/${typ}/${ns}${r}`, d])),
    [`assets/${ns}/models/${typ}/${ns}.json`]: json({ ...zamknieta, textures }),
    ...Object.fromEntries(rozne.map((k, j) => [`assets/${ns}/models/${typ}/${ns}_k${j}.json`, k])),
    [`assets/afto/items/${plik}.json`]: wskaz,
  };
  if (otwarta) {
    doGry[`assets/${ns}/models/${typ}/${ns}_open.json`] = json({ ...bryla(otwarta), textures });
    doGry[`assets/minecraft/items/${jako}.json`] = wskaz;
    doGry[`assets/minecraft/blockstates/${jako}.json`] = json({
      variants: Object.fromEntries(["south", "west", "north", "east"].flatMap((f, i) => ["", "_open"].map((o) => [`facing=${f},open=${!!o}`, { model: `${ns}:${typ}/${ns}${o}`, y: i * 90 }]))),
    });
  } else doGry[`assets/minecraft/items/${jako}.json`] = wskaz; // opis przedmiotu podmienia każdy przedmiot, też łuk przy naciąganiu
  // w pluginach skrzynka jest meblem: przodem na północ i w pełnej wielkości
  const obrocone = Object.fromEntries(Object.entries(display).map(([k, d]) => [k, { ...d, rotation: [d.rotation[0], d.rotation[1] - 180, d.rotation[2]] }]));
  const mebel = (e: Klocek[]) => bryla(PixelModel.odwroc(e), { ...obrocone, fixed: CALA, head: CALA });
  const klatka = m.klatek > 1 ? await png(m.px.slice(0, m.S * m.S * 4), m.S, m.S) : (obrazki[".png"] as Buffer);
  return {
    plik: `${ns}_komplet.zip`,
    dane: zip({
      ...(otwarta ? plikiPluginow(ns, s.nazwa, jako, mebel(m.elements), obrazki, mebel(otwarta), !!a) : plikiPluginow(ns, s.nazwa, jako, zamknieta, obrazki, undefined, !!a)),
      ...((s.zawias || a) && { [`ModelEngine/${ns}.bbmodel`]: bbmodelRuchomy(s.nazwa, ns, PixelModel.odwroc(m.elements), s.zawias ? [s.zawias[0], 16 - s.zawias[1]] : null, a ? (s.anim!.czesci as Czesc[]) : [], s.anim?.czas ?? 0, klatka, m.S) }),
      [`Minecraft/${ns}.zip`]: zip(doGry),
      [`Blockbench/${ns}.bbmodel`]: bbmodel(s.nazwa, ns, m.elements, display, klatka, m.S, typ),
      ...Object.fromEntries(Object.entries(obrazki).map(([r, d]) => [`Tekstury/${ns}${r}`, d])),
    }),
  };
}
