import sharp from "sharp";
import { id } from "./auth/crypto";
import { bbmodel } from "./bbmodel";
import { all, one, run } from "./db";
import { showCode } from "./icon-keys";
import modele from "./pixel/modele.json";
import PixelModel from "./pixel/model.js";
import { png } from "./pixel/obraz";
import { plikiPluginow } from "./pluginy";
import { zip } from "./zip";

/*
 * Modele 3D do Minecrafta: projekt modelu i silnik zostają na serwerze. Strona zna id, nazwę i gotową bryłę z teksturą.
 * id gotowego modelu to jego numer w modele.json, wygenerowanego: losowe id z tabeli models.
 */

export type Spec = ReturnType<typeof PixelModel.popraw>;
type Typ = keyof typeof PixelModel.TYPY;

export const PRZYKLADY = modele; // wszystkie są wzorem dla AI, na stronie widać pierwsze cztery
const GOTOWE = modele.slice(0, 4).map((m) => PixelModel.popraw(m));
const dlaStrony = (model: string, s: Spec) => ({ id: model, nazwa: s.nazwa });
export const gotoweModele = () => GOTOWE.map((s, i) => dlaStrony(String(i), s));

export async function zapiszModel(s: Spec, owner: string, opis: string) {
  const nowy = id();
  await run("INSERT INTO models (id, owner, opis, spec, created_at) VALUES (?, ?, ?, ?, ?)", [nowy, owner, opis, JSON.stringify(s), Date.now()]);
  return dlaStrony(nowy, s);
}

const ostatnie = async (owner: string, ile: number) =>
  (await all<{ id: string; spec: string }>("SELECT id, spec FROM models WHERE owner = ? ORDER BY created_at DESC LIMIT ?", [owner, ile])).map((r) => ({ id: r.id, spec: JSON.parse(r.spec) as Spec }));
export const mojeModele = async (owner: string) => (await ostatnie(owner, 60)).map((r) => dlaStrony(r.id, r.spec));
export const pomysly = async (owner: string) => (await ostatnie(owner, 3)).map((r) => r.spec.pomysl || r.spec.nazwa);

// wszystkie wygenerowane modele do panelu: co ktoś wpisał, co dostał i na jakim kodzie
// shortcut: cała lista idzie na stronę, przy kilku tysiącach modeli dodaj stronicowanie w zapytaniu
export async function panelModele() {
  const rows = await all<{ id: string; opis: string | null; nazwa: string; code: string | null; note: string | null; created_at: number }>(
    "SELECT m.id, m.opis, json_extract(m.spec, '$.nazwa') AS nazwa, k.code, k.note, m.created_at FROM models m LEFT JOIN icon_keys k ON k.id = m.owner ORDER BY m.created_at DESC",
  );
  return rows.map((r) => ({ id: r.id, nazwa: r.nazwa, opis: r.opis, kto: r.code ? r.note || showCode(r.code) : "Ty", at: Number(r.created_at) }));
}

async function projekt(model: string): Promise<Spec | null> {
  if (GOTOWE[Number(model)]) return GOTOWE[Number(model)];
  const r = await one<{ spec: string }>("SELECT spec FROM models WHERE id = ?", [model]);
  return r && JSON.parse(r.spec);
}

// co model może podmienić w grze: nazwa pliku → nazwa po polsku
const ODMIANA: Record<string, [string, string]> = { wooden: ["Drewniany", "Drewniana"], stone: ["Kamienny", "Kamienna"], iron: ["Żelazny", "Żelazna"], golden: ["Złoty", "Złota"], diamond: ["Diamentowy", "Diamentowa"], netherite: ["Netherytowy", "Netherytowa"] };
const INNE: Record<string, string> = { mace: "Mace", bow: "Łuk", stick: "Patyk", blaze_rod: "Blaze rod" };
function przedmioty(typ: Typ): [string, string][] {
  const t = PixelModel.TYPY[typ], zenski = t.nazwa.endsWith("a") ? 1 : 0;
  return t.jako.map((j) => [j, INNE[j] ?? `${ODMIANA[j.split("_")[0]][zenski]} ${t.nazwa.toLowerCase()}`]);
}

const tekstura = (m: { px: Uint8ClampedArray; S: number }) => png(m.px, m.S, m.S);

// bryła do podglądu na stronie
export async function modelDlaStrony(model: string) {
  const s = await projekt(model);
  if (!s) return null;
  const m = PixelModel.zbuduj(s);
  return {
    ...dlaStrony(model, s),
    jako: GOTOWE[Number(model)] ? [] : przedmioty(s.typ as Typ), // gotowe modele są tylko na pokaz, bez pobierania
    elements: m.elements,
    png: `data:image/png;base64,${(await tekstura(m)).toString("base64")}`,
  };
}

const widok = (m: ReturnType<typeof PixelModel.zbuduj>, obrot: number[], w: number, h: number) =>
  sharp(PixelModel.obraz(m, obrot, w * 2, h * 2), { raw: { width: w * 2, height: h * 2, channels: 4 } }).resize(w, h).png().toBuffer();

export async function miniatura(model: string) {
  const s = await projekt(model);
  return s && widok(PixelModel.zbuduj(s), [14, 32, -38], 200, 200);
}

async function arkusz(kafle: Promise<Buffer>[], kolumn: number, w: number, h: number) {
  const obrazy = await Promise.all(kafle);
  return sharp({ create: { width: kolumn * w, height: Math.ceil(obrazy.length / kolumn) * h, channels: 3, background: "#5b5d6b" } })
    .composite(obrazy.map((input, i) => ({ input, left: (i % kolumn) * w, top: Math.floor(i / kolumn) * h })))
    .png()
    .toBuffer();
}
// to, co AI dostaje do obejrzenia: przykłady (z przodu, z ukosa, z tyłu) i jego własny model (jeszcze z boku)
const WIDOKI = [[4, 0, 0], [14, 38, 0], [14, -145, 0], [6, 90, 0]];
let przyklady: Promise<Buffer> | undefined;
export const obrazPrzykladow = () => (przyklady ??= arkusz(modele.flatMap((p) => { const m = PixelModel.zbuduj(PixelModel.popraw(p)); return WIDOKI.slice(0, 3).map((o) => widok(m, o, 200, 300)); }), 6, 200, 300));
export const obrazModelu = (s: Spec) => { const m = PixelModel.zbuduj(s); return arkusz(WIDOKI.map((o) => widok(m, o, 280, 420)), 4, 280, 420); };

// Jeden zip ze wszystkim: paczka zasobów do gry (też zip), pliki do pluginów, projekt do Blockbencha i tekstura.
// Paczka zasobów od razu podmienia wybrany przedmiot, a komendy mogą użyć modelu jako afto:<nazwa>.
const OD = 46, DO = 9999; // 46 = 1.21.4; stare i nowe pola muszą się zgadzać, inaczej gra odrzuca paczkę
export async function paczka(model: string, jako: string) {
  const s = await projekt(model);
  if (!s || GOTOWE[Number(model)] || !PixelModel.TYPY[s.typ as Typ].jako.includes(jako)) return null;
  const m = PixelModel.zbuduj(s), json = (v: unknown) => JSON.stringify(v), obrazek = await tekstura(m);
  const bryla = { gui_light: "front", elements: m.elements, display: PixelModel.trzymanie(m, s) };
  const nazwa = s.nazwa.toLowerCase().replace(/ł/g, "l").normalize("NFD").replace(/[^a-z0-9 ]/g, "").trim().slice(0, 24).trim().replace(/ +/g, "_") || "model"; // krócej, bo Windows nie rozpakuje ścieżki ponad 260 znaków
  const plik = `${nazwa}_${model.slice(0, 4)}`; // dwa modele o tej samej nazwie nie nadpiszą się po złączeniu paczek
  const ns = `afto_${plik}`; // wszędzie ta sama nazwa, więc model poprawiony w Blockbenchu pasuje do paczki i do pluginów
  const doGry: Record<string, Buffer | string> = {
    "pack.mcmeta": json({ pack: { description: `${s.nazwa} - afto.works`, pack_format: OD, supported_formats: [OD, DO], min_format: OD, max_format: DO } }),
    "pack.png": await widok(m, [14, 32, -38], 128, 128),
    [`assets/${ns}/textures/item/${ns}.png`]: obrazek,
    [`assets/${ns}/models/item/${ns}.json`]: json({ ...bryla, textures: { 0: `${ns}:item/${ns}`, particle: `${ns}:item/${ns}` } }),
    [`assets/afto/items/${plik}.json`]: json({ model: { type: "minecraft:model", model: `${ns}:item/${ns}` } }),
  };
  for (const n of jako === "bow" ? ["bow", "bow_pulling_0", "bow_pulling_1", "bow_pulling_2"] : [jako]) doGry[`assets/minecraft/models/item/${n}.json`] = json({ parent: `${ns}:item/${ns}` });
  return {
    plik: `${ns}_komplet.zip`,
    dane: zip({
      ...plikiPluginow(ns, s.nazwa, jako, bryla, obrazek),
      [`Minecraft/${ns}.zip`]: zip(doGry),
      [`Blockbench/${ns}.bbmodel`]: bbmodel(s.nazwa, ns, m.elements, bryla.display, obrazek, m.S),
      [`Tekstury/${ns}.png`]: obrazek,
    }),
  };
}
