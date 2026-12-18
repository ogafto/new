import { id } from "./auth/crypto";
import { one, run } from "./db";
import gotowe from "./pixel/ikony.json";
import PixelMalowane from "./pixel/malowane.js";
import malowane from "./pixel/malowane.json";
import { gif, ikonaPng, png } from "./pixel/obraz";
import PixelRuch from "./pixel/ruch.js";
import PixelStyl from "./pixel/styl.js";
import { zip } from "./zip";

/*
 * Pixel icon: każda udana ikona trafia do tabeli icons, żeby dało się ją poprawić i animować.
 * Strona zna id, nazwę i obrazek, a animacje pobiera z /api/ikona?i=id&ruch=….
 * id gotowej ikony to jej numer na liście GOTOWE (najpierw malowane, potem afto), wygenerowanej: losowe id.
 * Losowe id zna tylko osoba, która ikonę zrobiła, więc samo id wystarczy, żeby ją zmienić.
 * Własna animacja (ruch „wlasna”) to klatki od AI zapisane przy ikonie: te same mapy z kilkoma zmienionymi pikselami.
 */

export type Ikona = string[] | { styl: string; kolory: object; mapa: string[] }; // mapa stylu afto albo ikona malowana
const GOTOWE: { nazwa: string; ikona: Ikona }[] = [...malowane.map((g) => ({ nazwa: g.nazwa, ikona: g })), ...gotowe.map((g) => ({ nazwa: g.nazwa, ikona: g.mapa }))];
export const gotoweIkony = () => Promise.all(GOTOWE.map(async (g, i) => ({ id: String(i), nazwa: g.nazwa, obraz: await ikonaPng(g.ikona) })));

export async function zapiszIkone(nazwa: string, ikona: Ikona) {
  const nowa = id();
  await run("INSERT INTO icons (id, nazwa, ikona, created_at) VALUES (?, ?, ?, ?)", [nowa, nazwa, JSON.stringify(ikona), Date.now()]);
  return nowa;
}

export const wygenerowana = (ikona: string) => !GOTOWE[Number(ikona)];
export async function ikonaZBazy(ikona: string): Promise<{ nazwa: string; ikona: Ikona; klatki?: Klatki } | null> {
  if (!wygenerowana(ikona)) return GOTOWE[Number(ikona)];
  const r = await one<{ nazwa: string; ikona: string; klatki: string | null }>("SELECT nazwa, ikona, klatki FROM icons WHERE id = ?", [ikona]);
  return r && { nazwa: r.nazwa, ikona: JSON.parse(r.ikona) as Ikona, ...(r.klatki && { klatki: JSON.parse(r.klatki) as Klatki }) };
}

// ---------- własna animacja od AI ----------
export type Klatki = { ms: number; kolory: Record<string, string>; klatki: string[][] };
const ZNAKI_AFTO = new Set([".", ...Object.keys(PixelStyl.MATERIALY), ...Object.keys(PixelStyl.PLASKIE)]);
const ZNAK = /^[a-zA-Z0-9]$/, KOLOR = /^#[0-9a-f]{6}$/i;
// odpowiedź AI → klatki do zapisu albo opis błędu; ikona stoi w miejscu, więc klatki nie są wyśrodkowywane
export function sprawdzKlatki(ikona: Ikona, odp: { ms?: unknown; kolory?: unknown; klatki?: unknown }): Klatki | string {
  const afto = Array.isArray(ikona), baza = afto ? ikona : ikona.mapa, N = baza.length;
  const kolory: Record<string, string> = {};
  if (!afto) for (const k of Array.isArray(odp.kolory) ? odp.kolory.slice(0, 6) : []) if (ZNAK.test(k?.znak) && KOLOR.test(k?.kolor) && !(k.znak in ikona.kolory)) kolory[k.znak] = k.kolor.toLowerCase();
  const wolno = afto ? (z: string) => ZNAKI_AFTO.has(z) : (z: string) => z === "." || z in ikona.kolory || z in kolory;
  const klatki = (Array.isArray(odp.klatki) ? odp.klatki.slice(0, 12) : []).map((k) => (Array.isArray(k) ? k.map((w) => String(w).trim()) : []));
  if (klatki.length < 2) return "za mało klatek";
  if (klatki.some((k) => k.length !== N || k.some((w) => w.length !== N))) return `każda klatka musi mieć ${N} wierszy po ${N} znaków`;
  if (klatki.some((k) => [...k.join("")].some((z) => !wolno(z)))) return "nieznane znaki w klatkach";
  if (klatki.every((k) => k.join("") === klatki[0].join(""))) return "klatki się nie różnią";
  return { ms: Math.round(Math.min(400, Math.max(60, Number(odp.ms) || 120))), kolory, klatki };
}
// klatki → obrazy RGBA w tym samym stylu co ikona (afto: ten sam numer odcieni, żeby kolory nie skakały)
function obrazyKlatek(ikona: Ikona, k: Klatki) {
  if (Array.isArray(ikona)) { const nr = PixelStyl.styl(ikona); return k.klatki.map((m) => PixelStyl.rysuj(m, nr)); }
  return k.klatki.map((mapa) => PixelMalowane.rysuj({ ...ikona, kolory: { ...ikona.kolory, ...k.kolory }, mapa }));
}
export const zapiszKlatki = (ikona: string, k: Klatki) => run("UPDATE icons SET klatki = ? WHERE id = ?", [JSON.stringify(k), ikona]);

const plikIkony = (nazwa: string) => nazwa.toLowerCase().replace(/ł/g, "l").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) || "ikona";

const CZYTAJ = (nazwa: string, plik: string, bok: number, klatek: number) => `${nazwa} - afto.works
Animowana tekstura do Minecraft Java: ${klatek} klatek po ${bok} x ${bok} px, jedna pod drugą.

1. Skopiuj ${plik}.png i ${plik}.png.mcmeta razem do folderu z teksturami przedmiotów w paczce zasobów, np. assets/minecraft/textures/item
2. Nazwij oba pliki tak jak tekstura, którą podmieniasz, np. diamond.png i diamond.png.mcmeta
3. W ItemsAdder, Oraxen i Nexo wrzuć oba pliki do folderu z teksturami i wpisz nazwę tekstury w konfiguracji przedmiotu

Bez pliku .mcmeta gra pokaże wszystkie klatki naraz.
Prędkość zmienisz w pliku .mcmeta: frametime to czas jednej klatki, 20 to sekunda.
`;

const KLATKA = 2; // tyle 1/20 sekundy trwa klatka, tyle samo co w podglądzie na stronie
export const RUCHY: string[] = [...PixelRuch.RUCHY, "wlasna"];
// Animacja ikony: film do podglądu (klatki jedna pod drugą), GIF albo zip z teksturą do Minecrafta. Gotowe ikony są tylko na pokaz, więc bez pobierania.
export async function ruchIkony(ikona: string, ruch: string, jako: "gif" | "zip" | null, skala: number) {
  const r = await ikonaZBazy(ikona);
  if (!r || (jako && !wygenerowana(ikona)) || (ruch === "wlasna" && !r.klatki)) return null;
  // własna animacja: podgląd na stronie leci co 100 ms, więc dłuższa klatka powtarza się w pasku; GIF i gra dostają prawdziwy czas
  const k = ruch === "wlasna" ? r.klatki! : null, obrazy = k && obrazyKlatek(r.ikona, k);
  const obrazek = obrazy ? (jako ? obrazy : obrazy.flatMap((o) => Array(Math.max(1, Math.round(k.ms / 100))).fill(o))) : Array.isArray(r.ikona) ? PixelStyl.rysuj(r.ikona) : PixelMalowane.rysuj(r.ikona);
  const plik = plikIkony(r.nazwa), film = PixelRuch.film(obrazek, ruch, jako === "zip"), obraz = () => png(film.data, film.W, film.H * film.klatek);
  if (jako === "gif") return { plik: `${plik}${skala > 1 ? `-x${skala}` : ""}.gif`, typ: "image/gif", dane: await gif(film, skala, k ? k.ms : KLATKA * 50) };
  if (jako === "zip") return { plik: `${plik}.zip`, typ: "application/zip", dane: zip({ [`${plik}.png`]: await obraz(), [`${plik}.png.mcmeta`]: JSON.stringify({ animation: { frametime: k ? Math.max(1, Math.round(k.ms / 50)) : KLATKA } }), "CZYTAJ.txt": CZYTAJ(r.nazwa, plik, film.W, film.klatek) }) };
  return { plik: null, typ: "image/png", dane: await obraz() };
}
